import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSnapshot } from '../../src/lib/statistics/core.ts';

function snapshot(count = 20) {
  const match = (i, team, other) => ({ id: team * 100 + i, fecha: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    estado: 'FINISHED', equipo_local_id: i % 2 ? other : team, equipo_visitante_id: i % 2 ? team : other,
    goles_local: 3, goles_visitante: 1, competicion: { id: 1, nombre: 'LaLiga' },
    estadisticas_partido: { tiros_local: 10, tiros_visitante: 5, tiros_arco_local: 5, tiros_arco_visitante: 2,
      posesion_local: 60, posesion_visitante: 40, rojas_local: 0, rojas_visitante: null,
      pases_local: 100, pases_visitante: 50, pases_correctos_local: 80, pases_correctos_visitante: 20 } });
  return { actualizado_at: '2026-02-01T00:00:00Z', equipo: { id: 1, nombre: 'Barcelona' }, rival: { id: 2, nombre: 'Sevilla' },
    proximo: { ...match(31, 1, 2), estado: 'SCHEDULED' },
    ventanas: ['barcelona', 'rival'].flatMap((rol, k) => Array.from({ length: count }, (_, i) =>
      ({ rol, posicion: count - i, partido: match(i, k + 1, 3) }))) };
}
const barcaRows = s => s.ventanas.filter(r => r.rol === 'barcelona');
const metrics = (s, size = 20) => analyzeSnapshot(s).barcelona.overall.windows[size].metrics;

test('home/away perspective and contextual split follow next fixture, including reversed context', () => {
  const s = snapshot();
  const a = analyzeSnapshot(s);
  assert.equal(a.barcelona.contextualVenue, 'away');
  assert.equal(a.rival.contextualVenue, 'home');
  const b = a.barcelona.contextual.windows[20].metrics;
  assert.equal(b.played.value, 10); assert.equal(b.goalsFor.value, 10); assert.equal(b.goalsAgainst.value, 30);
  assert.equal(b.shotsAverage.value, 5); assert.equal(b.losses.value, 10);
  assert.equal(a.rival.contextual.windows[20].metrics.wins.value, 10);
  s.proximo.equipo_local_id = 1; s.proximo.equipo_visitante_id = 2;
  assert.equal(analyzeSnapshot(s).barcelona.contextual.windows[20].metrics.shotsAverage.value, 10);
  assert.equal(analyzeSnapshot(s).rival.contextualVenue, 'away');
});
test('windows sort by date, select exactly 5/10/20, and contextual counts stay within each window', () => {
  const s = snapshot(23); s.ventanas.reverse();
  const a = analyzeSnapshot(s).barcelona;
  for (const size of [5, 10, 20]) {
    assert.equal(a.overall.windows[size].metrics.played.value, size);
    assert.equal(a.overall.windows[size].matchIds[0], 122);
  }
  assert.equal(a.contextual.windows[5].metrics.played.value, 2);
  assert.equal(a.contextual.windows[5].parentWindowSize, 5);
  assert.equal(a.overall.windows[20].matchIds.at(-1), 103);
});
test('null values do not become zero and each metric uses its own denominator', () => {
  const s = snapshot(3), rows = barcaRows(s);
  rows[0].partido.estadisticas_partido = { tiros_local: 0, rojas_local: 0 };
  rows[1].partido.estadisticas_partido = null;
  rows[2].partido.estadisticas_partido = { tiros_local: 12 };
  const m = metrics(s);
  assert.equal(m.shotsAverage.value, 6); assert.equal(m.shotsAverage.sampleSize, 2);
  assert.equal(m.shotsAverage.coveragePct, 66.666667); assert.equal(m.shotsAverage.reliability, 'low_coverage');
  assert.equal(m.redCardsAverage.value, 0); assert.equal(m.redCardsAverage.sampleSize, 1);
  assert.equal(m.possessionAverage.value, null); assert.equal(m.possessionAverage.sampleSize, 0);
  assert.equal(m.possessionAverage.reliability, 'unavailable');
});
test('missing scores excluded from outcomes, while independent goal samples remain usable', () => {
  const s = snapshot(2), rows = barcaRows(s);
  rows[0].partido.goles_local = null;
  const m = metrics(s);
  assert.equal(m.played.value, 2); assert.equal(m.wins.sampleSize, 1);
  assert.equal(m.goalsFor.value, 1); assert.equal(m.goalsFor.sampleSize, 1);
  assert.equal(m.goalsAgainst.value, 4); assert.equal(m.goalsAgainst.sampleSize, 2);
});
test('ratios use paired records and weighted totals, excluding absent/zero denominators', () => {
  const s = snapshot(4), rows = barcaRows(s);
  for (const r of rows) { r.partido.equipo_local_id = 1; r.partido.equipo_visitante_id = 3; }
  rows[0].partido.goles_local = 1; rows[0].partido.estadisticas_partido = { tiros_arco_local: 2, pases_local: 100, pases_correctos_local: 80 };
  rows[1].partido.goles_local = 3; rows[1].partido.estadisticas_partido = { tiros_arco_local: 10, pases_local: 300, pases_correctos_local: 150 };
  rows[2].partido.estadisticas_partido = { tiros_arco_local: null, pases_local: 500, pases_correctos_local: null };
  rows[3].partido.estadisticas_partido = { tiros_arco_local: 0, pases_local: 0, pases_correctos_local: 0 };
  const m = metrics(s);
  assert.equal(m.finishingRatio.value, 0.333333); assert.equal(m.finishingRatio.sampleSize, 2);
  assert.equal(m.passAccuracyPct.value, 57.5); assert.equal(m.passAccuracyPct.sampleSize, 2);
  assert.equal(m.passesAverage.sampleSize, 4);
});
test('zero denominators, absent contextual games and empty windows produce no Infinity/NaN', () => {
  const s = snapshot(1); barcaRows(s)[0].partido.estadisticas_partido = { tiros_arco_local: 0, pases_local: 0, pases_correctos_local: 0 };
  const a = analyzeSnapshot(s);
  assert.equal(a.barcelona.overall.windows[5].metrics.finishingRatio.value, null);
  assert.equal(a.barcelona.overall.windows[5].metrics.passAccuracyPct.value, null);
  assert.equal(a.barcelona.contextual.windows[5].metrics.played.value, 0);
  assert.equal(a.barcelona.contextual.windows[5].metrics.goalsFor.value, null);
  assert.equal(metrics(snapshot(0)).played.value, 0);
  assert.ok(!JSON.stringify(a).includes('Infinity'));
});
test('coverage threshold is explicit and independent for possession and other statistics', () => {
  const s = snapshot(5), rows = barcaRows(s);
  rows[0].partido.estadisticas_partido = null;
  assert.equal(metrics(s).possessionAverage.coveragePct, 80);
  assert.equal(metrics(s).possessionAverage.reliability, 'sufficient_coverage');
  rows[1].partido.estadisticas_partido = null;
  assert.equal(metrics(s).possessionAverage.reliability, 'low_coverage');
  assert.equal(metrics(s).goalsForAverage.coveragePct, 100);
});
test('trends use averages and defensive/card direction is inverted; unavailable metrics stay unavailable', () => {
  const s = snapshot();
  for (const [i, r] of barcaRows(s).entries()) {
    Object.assign(r.partido, { equipo_local_id: 1, equipo_visitante_id: 3, goles_local: i >= 15 ? 4 : 0, goles_visitante: i >= 15 ? 0 : 2,
      estadisticas_partido: { tiros_local: i >= 15 ? 20 : 10, amarillas_local: i >= 15 ? 1 : 3 } });
  }
  const t = analyzeSnapshot(s).barcelona.overall.trends;
  assert.equal(t.last5Vs20.goalsForAverage.delta, 3);
  assert.equal(t.last5Vs20.goalsForAverage.relativeChangePct, 300);
  assert.equal(t.last10Vs20.goalsForAverage.delta, 1);
  assert.equal(t.last5Vs20.goalsAgainstAverage.direction, 'down');
  assert.equal(t.last5Vs20.goalsAgainstAverage.change, 'improvement');
  assert.equal(t.last5Vs20.yellowCardsAverage.change, 'improvement');
  assert.equal(t.last5Vs20.redCardsAverage.direction, 'unavailable');
  assert.equal(t.last5Vs20.shotsAverage.delta, 7.5);
});
test('zero trend baseline gives null relative change and stable absolute direction', () => {
  const s = snapshot(); for (const r of barcaRows(s)) r.partido.goles_local = r.partido.goles_visitante = 0;
  const t = analyzeSnapshot(s).barcelona.overall.trends.last5Vs20.goalsForAverage;
  assert.equal(t.relativeChangePct, null); assert.equal(t.delta, 0); assert.equal(t.direction, 'stable');
});
test('reject duplicate, unrelated, friendly and unfinished matches instead of silently counting them', () => {
  const s = snapshot(2); s.ventanas.push(s.ventanas[0]); assert.throws(() => analyzeSnapshot(s), /duplicados/);
  const other = snapshot(1); other.ventanas[0].partido.equipo_local_id = 8; assert.throws(() => analyzeSnapshot(other), /ajeno/);
  const friendly = snapshot(1); friendly.ventanas[0].partido.competicion.nombre = 'Club Friendlies'; assert.throws(() => analyzeSnapshot(friendly), /Amistoso/);
  const pending = snapshot(1); pending.ventanas[0].partido.estado = 'SCHEDULED'; assert.throws(() => analyzeSnapshot(pending), /no finalizado/);
});
