import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getMatchById } from "../../src/lib/football-api.ts";
import { selectSavedPostmatchValidation } from "../../src/lib/postmatch-validation.ts";
import { buildPostmatchValidation } from "../lib/postmatch-persistence.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/postmatch-barcelona-getafe-99.json", import.meta.url), "utf8"));

function database({ missing = false, errorTable } = {}) {
  const calls = [];
  // Deliberately a different season and competition from the old dashboard filters.
  const rows = {
    partidos: missing ? [] : [{ ...fixture.match, temporada_id: 3, competicion_id: 8, jornada: "8", fase: null, estadio: "Camp Nou", arbitro: "J. Manzano" }],
    temporadas: [{ id: 3, nombre: "2026/27" }],
    competiciones: [{ id: 8, nombre: "Otra competición" }],
    equipos: [{ id: 1, nombre: "Barcelona", escudo_url: null }, { id: 18, nombre: "Getafe", escudo_url: null }],
    eventos_partido: [{ partido_id: 99, tipo: "gol", minuto: 10, minuto_extra: null, equipo_id: 1, jugador: "Jugador", asistente: null, detalle: null }],
    estadisticas_partido: [{ partido_id: 99, corners_local: 9, corners_visitante: 2, posesion_local: null, posesion_visitante: null, tiros_local: 23, tiros_visitante: 4, tiros_arco_local: 8, tiros_arco_visitante: 1, faltas_local: 9, faltas_visitante: 11, offsides_local: 1, offsides_visitante: 3, amarillas_local: 2, amarillas_visitante: 4, rojas_local: null, rojas_visitante: null }],
  };
  return {
    calls,
    from(table) {
      const filters = [];
      let single = false;
      return {
        select() { calls.push({ table, operation: "select" }); return this; },
        eq(column, value) { calls.push({ table, column, value }); filters.push(row => row[column] === value); return this; },
        in(column, values) { filters.push(row => values.includes(row[column])); return this; },
        order() { return this; }, limit() { return this; }, maybeSingle() { single = true; return this; },
        then(resolve, reject) {
          const data = rows[table].filter(row => filters.every(filter => filter(row)));
          return Promise.resolve({ data: single ? data[0] ?? null : data, error: table === errorTable ? { message: "denied" } : null }).then(resolve, reject);
        },
      };
    },
  };
}

for (const id of ["supabase-99", "99"]) {
  test(`${id} resolves match 99 directly, with real score, statistics and saved validation`, async () => {
    const db = database();
    const match = await getMatchById(id, { db, loadSeasons: async () => { throw new Error("Season-list fallback must not run"); } });
    assert.ok(match);
    assert.equal(match.id, "supabase-99");
    assert.equal(match.homeTeam.name, "Barcelona");
    assert.equal(match.awayTeam.name, "Getafe");
    assert.equal(match.scoreLabel, "3 - 0");
    assert.equal(match.status, "FINISHED");
    assert.equal(match.season, "2026/27");
    assert.equal(match.competition, "Otra competición");
    assert.deepEqual(match.corners, { home: 9, away: 2 });
    assert.deepEqual(match.shots, { home: 23, away: 4 });
    assert.deepEqual(match.shotsOnTarget, { home: 8, away: 1 });
    assert.equal(match.goals[0].player, "Jugador");
    assert.equal(db.calls.some(call => call.table === "partidos" && call.column === "id" && call.value === 99), true);
    assert.equal(db.calls.some(call => call.column === "nombre" || call.column === "temporada_id" || call.column === "competicion_id"), false);
    const record = { ...fixture.record, ...buildPostmatchValidation(fixture.record, fixture.match, "2026-10-11T23:00:00Z") };
    const validation = selectSavedPostmatchValidation(99, match.status, [record]);
    assert.equal(validation?.actual.score, "3-0");
  });
}

for (const source of ["mock", "api"]) {
  test(`${source} match IDs preserve the season-list fallback`, async () => {
    const legacy = { id: `${source}-fixture`, source };
    const match = await getMatchById(legacy.id, { db: { from() { throw new Error("No direct Supabase query for a legacy ID"); } },
      loadSeasons: async () => [{ competitions: [{ matches: [legacy] }] }],
    });
    assert.equal(match, legacy);
  });
}

test("a missing numeric API match can fall back, but an explicit Supabase ID cannot", async () => {
  const legacy = { id: "99", source: "api" };
  const dependencies = { db: database({ missing: true }), loadSeasons: async () => [{ competitions: [{ matches: [legacy] }] }] };
  assert.equal(await getMatchById("99", dependencies), legacy);
  assert.equal(await getMatchById("supabase-99", dependencies), undefined);
});

test("invalid internal IDs do not query Supabase", async () => {
  const fail = () => { throw new Error("Unexpected read"); };
  for (const id of ["supabase-0", "supabase--99", "supabase-99-extra", "supabase-9007199254740992"]) {
    assert.equal(await getMatchById(id, { db: { from: fail }, loadSeasons: fail }), undefined);
  }
});

test("Supabase errors propagate instead of disguising a read failure as a missing match", async () => {
  for (const errorTable of ["partidos", "temporadas", "competiciones", "equipos"]) {
    await assert.rejects(getMatchById("supabase-99", { db: database({ errorTable }) }), /denied/);
  }
});
