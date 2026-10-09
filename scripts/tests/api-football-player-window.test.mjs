import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const source = readFileSync(new URL('../sync-api-football-player-window.mjs', import.meta.url), 'utf8')
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*"[^"]+";/g, '')
  .split('// RUN')[0];
const plan = { plan: 'Free plans do not have access to this date, try from 2026-10-08 to 2026-10-10.' };

function runtime({ errors = plan, status = 200, body, networkError, matchStatus = 'FINISHED', date = '2026-03-07' } = {}) {
  const warnings = [];
  const matches = [
    { partidoId: 1, date, homeName: 'Athletic Club', awayName: 'Barcelona', match: { estado: matchStatus } },
    { partidoId: 2, date: '2026-03-01', homeName: 'Barcelona', awayName: 'Other', match: { estado: 'FINISHED' } },
  ];
  let calls = 0;
  let writes = 0;
  const context = vm.createContext({
    process: { env: { API_FOOTBALL_KEY: 'test', SUPABASE_URL: 'https://example.test', SUPABASE_SECRET_KEY: 'test' }, argv: ['node', 'sync', '--write'] },
    loadEnv() {}, canonical: value => value,
    createClient: () => ({ from() { writes++; throw new Error('Unexpected DB write'); } }),
    console: { log() {}, table() {}, warn: value => warnings.push(value) },
    AbortSignal, setTimeout,
    fetch: async () => {
      calls++;
      if (networkError) throw new Error(networkError);
      return { ok: status === 200, status, headers: { get: () => null }, json: async () => body ?? { errors, response: [] } };
    },
    matches,
  });
  vm.runInContext(source + `
    loadState = async () => ({ membership: matches, matches, teams: [] });
    selectedMembership = () => matches;
    localMatchContext = (_state, match) => match;
    cacheStatus = (_state, match) => ({ complete: match.partidoId === 2, homeCount: 11, awayCount: 11 });
    resolveApiFootballId = async () => {
      await apiFootballGet('/fixtures?date=2026-03-07');
      return { apiFootballId: 123 };
    };
    sleep = async () => {};
    globalThis.run = main;
    globalThis.prepare = match => prepareMatchSafely({}, match);
  `, context);
  return { context, matches, warnings, calls: () => calls, writes: () => writes };
}

test('historical plan denial completes WRITE process, preserves cache and writes no empty rows', async () => {
  const r = runtime();
  const result = await r.context.prepare(r.matches[0]);
  assert.equal(result.historicalSkipped, true);
  assert.equal(result.pendingCode, 'historical_plan_access');
  assert.equal(result.players.length, 0);
  await assert.doesNotReject(r.context.run());
  assert.match(r.warnings.join('\n'), /HISTÓRICO OMITIDO · API-Football Free no permite consultar esa fecha\./);
  assert.equal(r.writes(), 0);
  assert.equal(r.calls(), 2); // one direct preparation, one main; cached match makes no request
});

for (const [name, options] of [
  ['current completed match', { date: new Date().toISOString().slice(0, 10) }],
  ['upcoming match', { matchStatus: 'SCHEDULED', date: '2099-01-01' }],
  ['unfinished historical match', { matchStatus: 'IN_PLAY' }],
  ['credentials', { status: 401 }],
  ['quota', { errors: { requests: 'daily limit reached' } }],
  ['HTTP quota', { status: 429 }],
  ['network', { networkError: 'fetch failed' }],
  ['malformed response', { body: {} }],
  ['malformed plan response', { body: { errors: plan, response: {} } }],
  ['other plan denial', { errors: { plan: 'Upgrade your subscription' } }],
  ['mixed errors', { errors: { ...plan, token: 'Invalid key' } }],
]) {
  test(`${name} remains fatal`, async () => {
    const r = runtime(options);
    await assert.rejects(r.context.run());
    assert.equal(r.writes(), 0);
    assert.equal(r.warnings.length, 0);
  });
}

test('Supabase read failure remains fatal', async () => {
  const r = runtime();
  vm.runInContext('loadState = async () => { throw new Error("Supabase unavailable"); };', r.context);
  await assert.rejects(r.context.run(), /Supabase unavailable/);
  assert.equal(r.calls(), 0);
  assert.equal(r.writes(), 0);
});


test('historical plan denial exits the process with code 0', () => {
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

