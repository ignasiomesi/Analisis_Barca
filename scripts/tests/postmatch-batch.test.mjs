import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { saveAllPostmatchValidations } from "../lib/postmatch-batch.mjs";
import { buildPostmatchValidation } from "../lib/postmatch-persistence.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/postmatch-barcelona-getafe-99.json", import.meta.url), "utf8"));
const evaluatedAt = "2026-10-11T23:00:00Z";
function entry(id) {
  const { record, match } = structuredClone(fixture);
  match.id = id;
  record.id = id * 10; record.partido_id = id;
  record.prematch.nextMatch.id = id;
  for (const prediction of Object.values(record.prematch.simulations)) prediction.match.id = id;
  return { record, match };
}

function database(entries) {
  const db = {
    records: entries.map(row => row.record), matches: entries.map(row => row.match),
    writes: [], ranges: [], readErrorTable: null, writeError: false, invalidResponseTable: null,
    from(table) {
      const filters = []; const orders = [];
      let range; let single = false; let payload;
      return {
        select() { return this; },
        eq(column, value) { filters.push(row => row[column] === value); return this; },
        is(column, value) { filters.push(row => row[column] === value); return this; },
        in(column, values) { filters.push(row => values.includes(row[column])); return this; },
        order(column, options) { orders.push([column, options.ascending]); return this; },
        range(start, end) { range = [start, end]; db.ranges.push(range); return this; },
        maybeSingle() { single = true; return this; },
        update(value) { payload = structuredClone(value); return this; },
        then(resolve, reject) {
          if (table === db.readErrorTable && !payload || payload && db.writeError) {
            return Promise.resolve({ data: null, error: { message: "denied" } }).then(resolve, reject);
          }
          let rows = (table === "partidos" ? db.matches : db.records).filter(row => filters.every(filter => filter(row)));
          if (payload) {
            for (const row of rows) { Object.assign(row, payload); db.writes.push({ id: row.id, payload }); }
            return Promise.resolve({ data: rows.map(row => ({ id: row.id })), error: null }).then(resolve, reject);
          }
          rows.sort((a, b) => {
            for (const [key, ascending] of orders) {
              if (a[key] !== b[key]) return (a[key] < b[key] ? -1 : 1) * (ascending ? 1 : -1);
            }
            return 0;
          });
          if (range) rows = rows.slice(range[0], range[1] + 1);
          const data = table === db.invalidResponseTable ? {} : single ? rows[0] ?? null : rows;
          return Promise.resolve({ data: structuredClone(data), error: null }).then(resolve, reject);
        },
      };
    },
  };
  return db;
}
const run = (db, write = false) => saveAllPostmatchValidations({ db, write, evaluatedAt });

test("preview identifies complete, pending, incomplete and already validated matches without writes", async () => {
  const validated = entry(99);
  Object.assign(validated.record, buildPostmatchValidation(validated.record, validated.match, evaluatedAt));
  const eligible = entry(101);
  const incomplete = entry(102); delete incomplete.record.prematch.simulations["simulation-v1.2"];
  const pending = entry(103); pending.match.estado = "SCHEDULED";
  const noResult = entry(104); noResult.match.goles_local = null;
  const db = database([validated, eligible, incomplete, pending, noResult]);
  const before = structuredClone(db.records);
  const result = await run(db);
  assert.deepEqual(result.summary, { considered: 5, eligible: 1, written: 0, unchanged: 1, skipped: 3, incomplete: 1 });
  assert.equal(result.results.find(row => row.matchId === 99).action, "unchanged");
  assert.equal(result.results.find(row => row.matchId === 101).action, "preview");
  assert.equal(result.results.find(row => row.matchId === 102).code, "incomplete_snapshots");
  assert.equal(result.results.find(row => row.matchId === 103).code, "not_finished");
  assert.equal(result.results.find(row => row.matchId === 104).code, "missing_result");
  assert.deepEqual(db.records, before);
  assert.equal(db.writes.length, 0);
});

test("write validates complete snapshots once and preserves all prematch predictions", async () => {
  const incomplete = entry(2); incomplete.record.prematch.simulations = {};
  const db = database([entry(1), incomplete]);
  const before = db.records.map(record => structuredClone(record.prematch));
  const first = await run(db, true);
  assert.equal(first.summary.written, 1);
  assert.equal(first.summary.incomplete, 1);
  const saved = structuredClone(db.records);
  const second = await run(db, true);
  assert.equal(second.summary.written, 0);
  assert.equal(second.summary.unchanged, 1);
  assert.deepEqual(db.records, saved);
  assert.deepEqual(db.records.map(record => record.prematch), before);
  assert.deepEqual(Object.keys(db.writes[0].payload).sort(), ["resultado_real", "validacion", "validado_at"]);
});

test("concurrent batch runs save each match only once", async () => {
  const db = database([entry(1), entry(2)]);
  const before = db.records.map(record => structuredClone(record.prematch));
  const runs = await Promise.all([run(db, true), run(db, true)]);
  assert.equal(runs.reduce((sum, result) => sum + result.summary.written, 0), 2);
  assert.equal(db.writes.length, 2);
  assert.equal(new Set(db.writes.map(row => row.id)).size, 2);
  assert.deepEqual(db.records.map(record => record.prematch), before);
});

test("history is paginated and the batch is independent of the active analysis window", async () => {
  const entries = Array.from({ length: 101 }, (_, index) => entry(index + 1));
  for (const row of entries) row.match.estado = "SCHEDULED";
  const db = database(entries);
  assert.equal((await run(db)).summary.considered, 101);
  assert.deepEqual(db.ranges, [[0, 99], [100, 199]]);
  assert.equal(db.writes.length, 0);
});

test("missing model fields skip the match instead of failing the batch", async () => {
  const row = entry(1); row.record.prematch.simulations["simulation-v1.2"].expectedGoals.home = null;
  const result = await run(database([row]));
  assert.equal(result.results[0].code, "incomplete_snapshots");
  const partial = entry(2); partial.record.prematch.simulations["simulation-v1.2"].mostCommonScorelines[0].probabilityPct = null;
  assert.equal((await run(database([partial]))).summary.incomplete, 1);
});

test("models from different snapshots are never combined", async () => {
  const a = entry(1); const b = entry(1); b.record.id += 1;
  delete a.record.prematch.simulations["simulation-v1.2"];
  delete b.record.prematch.simulations["dixon-coles-v1"];
  const db = database([a, b]); db.matches = [a.match];
  const result = await run(db, true);
  assert.equal(result.summary.incomplete, 1);
  assert.equal(db.writes.length, 0);
});

test("malformed data is fatal before any candidate is written", async () => {
  for (const corrupt of [
    row => { row.match.goles_local = -1; },
    row => { row.record.prematch.simulations["simulation-v1.2"].outcomes.homeWin.probabilityPct = 101; },
    row => { row.record.prematch.simulations["simulation-v1.2"].generatedAt = "invalid"; },
    row => { row.record.prematch.simulations = []; },
    row => { row.record.prematch.simulations["simulation-v1.2"].version = "wrong-model"; },
    row => {
      delete row.record.prematch.simulations["dixon-coles-v1"];
      row.record.prematch.simulations["simulation-v1.2"].outcomes.homeWin.probabilityPct = 99;
    },
  ]) {
    const bad = entry(1); corrupt(bad);
    const db = database([entry(2), bad]);
    await assert.rejects(run(db, true));
    assert.equal(db.writes.length, 0);
  }
});

test("Supabase read/write errors and orphaned history stay fatal", async () => {
  for (const table of ["analisis_historial", "partidos"]) {
    const db = database([entry(1)]); db.readErrorTable = table;
    await assert.rejects(run(db, true), /Supabase read/);
    const invalid = database([entry(1)]); invalid.invalidResponseTable = table;
    await assert.rejects(run(invalid), /Invalid Supabase/);
  }
  const write = database([entry(1)]); write.writeError = true;
  await assert.rejects(run(write, true), /Supabase write/);
  const orphan = database([entry(1)]); orphan.matches = [];
  await assert.rejects(run(orphan, true), /Missing match/);
});

test("empty history completes with no writes", async () => {
  const db = database([]);
  assert.equal((await run(db, true)).summary.considered, 0);
  assert.equal(db.writes.length, 0);
});
