import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const source = readFileSync(new URL('../sync-api-football-lineup-window.mjs', import.meta.url), 'utf8')
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*"[^"]+";/g, '')
  .split('// RUN')[0];
const plan = { plan: 'Free plans do not have access to this date, try from 2026-10-10 to 2026-10-12.' };

function runtime({ errors = plan, status = 200, body, networkError, jsonError, matchStatus = 'FINISHED', date = '2026-09-19', stage = 'fixture', remaining = null } = {}) {
  const warnings = [];
  const writes = [];
  let calls = 0;
  const matches = [1, 2, 3].map(id => ({ id, estado: matchStatus, fecha: date, equipo_local_id: 10, equipo_visitante_id: 20 }));
  const state = {
    teams: [{ id: 1, nombre: 'Barcelona' }, { id: 10, nombre: 'Trabzonspor' }, { id: 20, nombre: 'Galatasaray' }],
    matches,
    membership: matches.map(match => ({ partido_id: match.id, rol: 'rival', posicion: match.id })),
    partidoIdKey: 'partido_id',
  };
  const context = vm.createContext({
    process: { env: { API_FOOTBALL_KEY: 'test', SUPABASE_URL: 'https://example.test', SUPABASE_SECRET_KEY: 'test' }, argv: ['node', 'sync', '--role=rival', '--limit=3', '--write'] },
    loadEnv() {}, classifyFormationGridRole() {},
    createClient: () => ({ from() { throw new Error('Unexpected Supabase access'); } }),
    console: { log() {}, table() {}, warn: value => warnings.push(value) },
    AbortSignal, setTimeout, state, stage, writes,
    fetch: async () => {
      calls++;
      if (networkError) throw new Error(networkError);
      return { ok: status === 200, status, headers: { get: () => remaining }, json: async () => {
        if (jsonError) throw new Error('Invalid JSON');
        return body ?? { errors, response: [] };
      } };
    },
  });
  vm.runInContext(source + `
    loadState = async () => state;
    detectTargetTeam = () => state.teams[2];
    loadPlayerMappings = async () => ({ matchPlayers: [], playerIdByExternal: new Map(), matchPlayerByKey: new Map() });
    cachedStarterCount = id => id === 2 ? 11 : 0;
    resolveApiFootballFixtureId = async fixture => {
      if (stage === 'fixture' && fixture.partidoId === 1) await apiFootballGet('/fixtures?date=' + fixture.date);
      return { apiFootballId: fixture.partidoId };
    };
    const request = apiFootballGet;
    apiFootballGet = async path => path.endsWith('=3') ? { body: { response: [] }, remaining: null } : request(path);
    prepareTeamLineup = ({ fixture }) => ({ fixture, players: [], formation: '4-3-3' });
    writePreparedLineup = async prepared => { writes.push(prepared.fixture.partidoId); };
    sleep = async () => {};
    globalThis.run = main;
    globalThis.role = () => processRole({ role: 'rival', state, barcaId: 1 });
  `, context);
  return { context, warnings, writes, calls: () => calls };
}

for (const stage of ['fixture', 'lineup']) {
  test(`historical plan denial during ${stage} skips safely and continues through cache and later fixtures`, async () => {
    const r = runtime({ stage });
    const result = await r.context.role();
    const skipped = result.preparedItems[0];
    assert.equal(skipped.historicalSkipped, true);
    assert.equal(skipped.pendingCode, 'historical_plan_access');
    assert.equal(skipped.prepared, null);
    assert.equal(result.preparedItems[1].cached, true);
    assert.equal(result.preparedItems[2].pending, false);
    await assert.doesNotReject(r.context.run());
    assert.deepEqual(r.writes, [3]);
    assert.equal(r.calls(), 2);
    assert.match(r.warnings.join('\n'), /HISTÓRICO OMITIDO · API-Football Free no permite consultar esa fecha\./);
  });
}

for (const [name, options] of [
  ['short historical message', { errors: { plan: 'Free plans do not have access to this date' } }],
  ['extra-time result', { matchStatus: 'AFTER_ET' }],
  ['penalty result', { matchStatus: 'PEN' }],
]) {
  test(`${name} is skipped`, async () => {
    const r = runtime(options);
    await assert.doesNotReject(r.context.run());
    assert.deepEqual(r.writes, [3]);
  });
}

for (const [name, options] of [
  ['current completed match', { date: new Date().toISOString().slice(0, 10) }],
  ['upcoming match', { date: '2099-01-01', matchStatus: 'SCHEDULED' }],
  ['unfinished match', { matchStatus: 'IN_PLAY' }],
  ['unknown status', { matchStatus: null }],
  ['credentials HTTP', { status: 401 }],
  ['credentials payload', { errors: { token: 'Invalid key' } }],
  ['quota', { errors: { requests: 'daily limit reached' } }],
  ['HTTP quota', { status: 429 }],
  ['network', { networkError: 'fetch failed' }],
  ['invalid JSON', { jsonError: true }],
  ['malformed response', { body: {} }],
  ['malformed response entry', { body: { errors: {}, response: [null] } }],
  ['malformed lineup', { stage: 'lineup', body: { errors: {}, response: [{}] } }],
  ['malformed plan response', { body: { errors: plan, response: {} } }],
  ['other plan denial', { errors: { plan: 'Upgrade your subscription' } }],
  ['mixed errors', { errors: { ...plan, token: 'Invalid key' } }],
]) {
  test(`${name} remains fatal`, async () => {
    const r = runtime(options);
    await assert.rejects(r.context.run());
    assert.deepEqual(r.writes, []);
    assert.equal(r.warnings.length, 0);
  });
}

for (const method of ['loadState', 'loadPlayerMappings', 'writePreparedLineup']) {
  test(`Supabase failure in ${method} remains fatal`, async () => {
    const r = runtime({ errors: {} });
    vm.runInContext(`${method} = async () => { throw new Error('Supabase unavailable'); };`, r.context);
    await assert.rejects(r.context.run(), /Supabase unavailable/);
    assert.deepEqual(r.writes, []);
  });
}

test('invalid starting XI remains fatal', async () => {
  const r = runtime({ errors: {} });
  vm.runInContext(`prepareTeamLineup = () => { throw new MatchPendingError('Invalid starting XI', 'invalid_starting_xi'); };`, r.context);
  await assert.rejects(r.context.run(), /Invalid starting XI/);
});

test('exhausted quota blocks subsequent uncached fixtures', async () => {
  const r = runtime({ errors: {}, remaining: '0' });
  await assert.rejects(r.context.run(), /0 solicitudes/);
  assert.deepEqual(r.writes, []);
});

test('historical plan denial exits process with code 0', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-'], { encoding: 'utf8', input: `
    import vm from 'node:vm';
    const source = ${JSON.stringify(source)};
    const plan = ${JSON.stringify(plan)};
    ${runtime.toString()}
    await runtime().context.run();
  ` });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
});
