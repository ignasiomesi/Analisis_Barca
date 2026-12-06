import test from 'node:test';
import assert from 'node:assert/strict';
import { number, mapStats, mapEvents, selectWindow, selectNext, canonical, completeStats, completeEvents, STAT_COLUMNS } from '../lib/goal-api.mjs';

const fixture = (id, overrides = {}) => ({ id: String(id), homeTeamId: 'barca', awayTeamId: 'other',
  kickoffUtc: new Date(Date.UTC(2026, 0, id + 1)).toISOString(), matchStatus: 'FINISHED',
  homeTeamScore: '1', awayTeamScore: '0', league: { name: 'La Liga' }, ...overrides });
const statisticsBody = rows => ({ fixtureId: 'fixture-test', data: { match: { fullTime: rows,
  firstHalf: [{ type: 'Ball Possession', home: '50%', away: '50%' }] } } });
test('identical full-time duplicates collapse without warning', () => {
  const warnings = [];
  const s = mapStats(statisticsBody(Array(2).fill({ type: 'Ball Possession', home: '74%', away: '26%' })), w => warnings.push(w));
  assert.equal(s.posesion_local, 74); assert.equal(s.posesion_visitante, 26);
  assert.equal(warnings.length, 0);
});
test('conflicting duplicate pair becomes null and logs fixture, type and raw values', () => {
  const warnings = [];
  const rows = [{ type: 'Ball Possession', home: '74%', away: '26%' }, { type: 'Ball Possession', home: '69%', away: '31%' }];
  const s = mapStats(statisticsBody(rows), w => warnings.push(w));
  assert.equal(s.posesion_local, null); assert.equal(s.posesion_visitante, null);
  assert.deepEqual(warnings[0], { warning: 'Estadística contradictoria', fixtureId: 'fixture-test', type: 'Ball Possession', period: 'fullTime',
    values: [{ home: '74%', away: '26%' }, { home: '69%', away: '31%' }] });
});
test('absent statistics remain null and first half is not a fallback', () => {
  const s = mapStats(statisticsBody([]));
  assert.equal(s.posesion_local, null); assert.equal(s.rojas_local, null);
});
test('similar labels remain distinct; On Target never substitutes Shots On Goal', () => {
  const s = mapStats(statisticsBody([{ type: 'On Target', home: '10', away: '3' }, { type: 'Shots On Goal', home: '9', away: '3' }]));
  assert.equal(s.tiros_arco_local, 9);
  assert.equal(mapStats(statisticsBody([{ type: 'On Target', home: '10', away: '3' }])).tiros_arco_local, null);
});
test('conflict preserves valid stats, including zero, and cannot be replaced by a calculated percentage', () => {
  const s = mapStats(statisticsBody([
    { type: 'Corners', home: '18', away: '0' },
    { type: 'Ball Possession', home: '74%', away: '26%' }, { type: 'Ball Possession', home: '69%', away: '31%' },
    { type: 'Passes Total', home: '100', away: '100' }, { type: 'Passes Accurate', home: '80', away: '90' },
    { type: 'Passes %', home: '80%', away: '90%' }, { type: 'Passes %', home: '81%', away: '90%' },
  ]), () => {});
  assert.equal(s.posesion_local, null); assert.equal(s.corners_local, 18); assert.equal(s.corners_visitante, 0);
  assert.equal(s.pases_local, 100); assert.equal(s.porcentaje_pases_local, null); assert.equal(s.porcentaje_pases_visitante, null);
});
test('missing statistics stay null, explicit zero survives, percentages are derived only with denominator', () => {
  for (const value of [null, undefined, '', ' ', '-', 'unknown']) assert.equal(number(value), null);
  assert.equal(number('0'), 0);
  const stats = mapStats({ data: { match: { fullTime: [
    { type: 'Corners', home: '0', away: '5' }, { type: 'Corners', home: '0', away: '5' },
    { type: 'Passes Total', home: '0', away: '100' }, { type: 'Passes Accurate', home: '0', away: '80' },
  ] } } });
  assert.equal(stats.corners_local, 0);
  assert.equal(stats.rojas_local, null);
  assert.equal(stats.porcentaje_pases_local, null);
  assert.equal(stats.porcentaje_pases_visitante, 80);
  assert.equal(completeStats(stats), false);
  assert.equal(completeStats(Object.fromEntries(STAT_COLUMNS.map(k => [k, 0]))), true);
});
test('mixed competitions, extra-time and penalty finishes retained; friendlies and duplicates removed', () => {
  const fixtures = Array.from({ length: 22 }, (_, i) => fixture(i));
  fixtures[21].league.name = 'Club Friendlies';
  fixtures[20].league.name = 'Trofeo Joan Gamper';
  fixtures[19].league.name = 'Copa del Rey'; fixtures[19].matchStatus = 'AFTER_ET';
  fixtures[18].league.name = 'UEFA Champions League'; fixtures[18].matchStatus = 'AFTER_PEN';
  const result = selectWindow([...fixtures.reverse(), fixtures[0]], 'barca', Date.UTC(2026, 5));
  assert.equal(result.length, 20);
  assert.equal(result[0].id, '19'); assert.equal(result[1].id, '18');
  assert.throws(() => selectWindow([fixture(0)], 'barca', Date.UTC(2026, 5)), /Solo 1/);
  assert.throws(
    () => selectWindow([fixture(0, { league: { name: 'Unknown Cup' } })], 'barca', Date.UTC(2026, 5)),
    /Solo 1 oficiales completados para barca; ventana anterior conservada/,
  );
});
test('next fixture is sorted ascending, excludes friendlies and postponed matches', () => {
  const fixtures = [fixture(10), fixture(3), fixture(1)].map(f => ({ ...f, matchStatus: 'SCHEDULED' }));
  fixtures[2].league.name = 'Club Friendlies';
  assert.equal(selectNext(fixtures, Date.UTC(2026, 0, 1)).id, '3');
});
test('events preserve added time, absent assists and card colour', () => {
  const result = mapEvents({ data: [
    { type: 'GOAL', time: '90+3', awayScorer: 'Player', awayAssist: null },
    { type: 'CARD', time: '42', homeFault: 'Defender', card: 'red card' },
  ] });
  assert.equal(result[0].minuto_extra, 3); assert.equal(result[0].asistente, null);
  assert.equal(result[1].tipo, 'roja'); assert.equal(result[1].side, 'home');
});
test('cross-provider aliases match without broad substring matching', () => {
  assert.equal(canonical('Atlético de Madrid'), canonical('Atletico Madrid'));
  assert.equal(canonical('Celta de Vigo'), canonical('Celta Vigo'));
  assert.equal(canonical('La Liga'), canonical('LaLiga'));
  assert.notEqual(canonical('Barcelona W'), canonical('Barcelona'));
});
test('empty events cannot be considered complete when cards or goals are unknown', () => {
  const match = { equipo_local_id: 1, equipo_visitante_id: 2, goles_local: 0, goles_visitante: 0 };
  assert.equal(completeEvents([], { amarillas_local: null, rojas_local: null }, match), false);
  const stats = { amarillas_local: 0, amarillas_visitante: 0, rojas_local: 0, rojas_visitante: 0 };
  assert.equal(completeEvents([], stats, match), true);
});
