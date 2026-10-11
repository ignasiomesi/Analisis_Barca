import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildPostmatchValidation, savePostmatchValidation } from "../lib/postmatch-persistence.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/postmatch-barcelona-getafe-99.json", import.meta.url), "utf8"));
const evaluatedAt = "2026-10-11T23:00:00.000Z";

function database() {
  const db = {
    match: structuredClone(fixture.match), records: [structuredClone(fixture.record)], writes: [], attempts: [],
    readError: null, writeError: null, denyUpdate: false,
    from(table) {
      const filters = [];
      let payload;
      let single = false;
      return {
        select() { return this; },
        eq(key, value) { filters.push(row => row[key] === value); return this; },
        is(key, value) { filters.push(row => row[key] === value); return this; },
        order() { return this; },
        maybeSingle() { single = true; return this; },
        update(value) { payload = structuredClone(value); db.attempts.push(payload); return this; },
        then(resolve, reject) {
          if (payload) {
            if (db.writeError) return Promise.resolve({ data: null, error: db.writeError }).then(resolve, reject);
            const rows = db.records.filter(row => filters.every(filter => filter(row)));
            if (db.denyUpdate) return Promise.resolve({ data: [], error: null }).then(resolve, reject);
            for (const row of rows) Object.assign(row, payload);
            if (rows.length) db.writes.push(payload);
            return Promise.resolve({ data: rows.map(row => ({ id: row.id })), error: null }).then(resolve, reject);
          }
          const rows = (table === "partidos" ? [db.match].filter(Boolean) : db.records).filter(row => filters.every(filter => filter(row)));
          return Promise.resolve({ data: structuredClone(single ? rows[0] ?? null : rows), error: db.readError }).then(resolve, reject);
        },
      };
    },
  };
  return db;
}

const run = (db, write = false, date = evaluatedAt) => savePostmatchValidation({ db, matchId: 99, write, evaluatedAt: date });

test("preview prepares only the three validation fields and does not write", async () => {
  const db = database();
  const original = structuredClone(db.records);
  const result = await run(db);
  assert.equal(result.action, "preview");
  assert.equal(result.written, false);
  assert.deepEqual(db.records, original);
  assert.equal(db.attempts.length, 0);
  assert.deepEqual(Object.keys(result.payload).sort(), ["resultado_real", "validacion", "validado_at"]);
  assert.equal(result.payload.validacion.models["historical-bootstrap-v1"].exactScore.realScoreProbabilityPct, null);
  assert.equal(result.payload.validacion.models["simulation-v1.2"].evaluatedAt, evaluatedAt);
});

test("write saves once, preserves prematch, and a second run changes nothing", async () => {
  const db = database();
  const originalPrematch = structuredClone(db.records[0].prematch);
  assert.equal((await run(db, true)).action, "saved");
  const after = structuredClone(db.records[0]);
  assert.equal((await run(db, true, "2026-10-12T23:00:00.000Z")).action, "unchanged");
  assert.deepEqual(db.records[0], after);
  assert.deepEqual(db.records[0].prematch, originalPrematch);
  assert.equal(db.writes.length, 1);
  assert.equal(db.attempts.length, 1);
  assert.equal(db.records[0].resultado_real.score, "3-0");
  assert.equal(db.records[0].validado_at, evaluatedAt);
});

test("concurrent writers preserve the first validation using atomic null filters", async () => {
  const db = database();
  const results = await Promise.all([run(db, true), run(db, true, "2026-10-12T23:00:00.000Z")]);
  assert.equal(results.filter(result => result.written).length, 1);
  assert.equal(db.writes.length, 1);
  assert.equal(db.records[0].validado_at, evaluatedAt);
});

for (const field of ["validacion", "resultado_real", "validado_at"]) {
  test(`existing ${field} is protected even when validation is partial`, async () => {
    const db = database();
    db.records[0][field] = field === "validado_at" ? evaluatedAt : {};
    const before = structuredClone(db.records[0]);
    assert.equal((await run(db, true)).action, "unchanged");
    assert.deepEqual(db.records[0], before);
    assert.equal(db.attempts.length, 0);
  });
}

for (const change of [{ estado: "SCHEDULED" }, { goles_local: null }, { goles_visitante: -1 }]) {
  test(`rejects pending or unavailable actual result: ${JSON.stringify(change)}`, async () => {
    const db = database(); Object.assign(db.match, change);
    await assert.rejects(run(db, true), /completed match/);
    assert.equal(db.attempts.length, 0);
  });
}

for (const version of ["simulation-v1.2", "dixon-coles-v1", "recency-poisson-v1", "historical-bootstrap-v1"]) {
  test(`rejects missing ${version} without writing`, async () => {
    const db = database(); delete db.records[0].prematch.simulations[version];
    await assert.rejects(run(db, true), /Incomplete or invalid/);
    assert.equal(db.attempts.length, 0);
  });
}

test("four keys with incomplete or post-kickoff predictions are not complete snapshots", async () => {
  for (const change of [
    model => { model.expectedGoals.home = null; },
    model => { model.outcomes.homeWin.probabilityPct = 99; },
    model => { model.mostCommonScorelines = []; },
    model => { model.generatedAt = "2026-10-11T23:00:00Z"; },
    model => { model.version = "other"; },
  ]) {
    const db = database(); change(db.records[0].prematch.simulations["simulation-v1.2"]);
    await assert.rejects(run(db, true), /Incomplete or invalid/);
    assert.equal(db.attempts.length, 0);
  }
});

test("snapshots from different history rows are never combined", async () => {
  const db = database();
  const other = structuredClone(db.records[0]); other.id = 2;
  delete db.records[0].prematch.simulations["simulation-v1.2"];
  delete other.prematch.simulations["dixon-coles-v1"];
  db.records.push(other);
  await assert.rejects(run(db, true), /Incomplete or invalid/);
  assert.equal(db.attempts.length, 0);
});

test("missing history and Supabase errors remain fatal", async () => {
  const db = database(); db.records = [];
  await assert.rejects(run(db, true), /No frozen snapshots/);
  const denied = database(); denied.readError = { message: "denied" };
  await assert.rejects(run(denied, true), /Supabase read/);
  const failed = database(); failed.writeError = { message: "denied" };
  await assert.rejects(run(failed, true), /Supabase write/);
  assert.equal(failed.writes.length, 0);
  const silent = database(); silent.denyUpdate = true;
  await assert.rejects(run(silent, true), /not saved/);
});

test("invalid match ID or evaluation date is rejected", async () => {
  await assert.rejects(savePostmatchValidation({ db: database(), matchId: 0 }), /Invalid match ID/);
  assert.throws(() => buildPostmatchValidation(fixture.record, fixture.match, "invalid"), /evaluation date/);
  assert.throws(() => buildPostmatchValidation(fixture.record, fixture.match, "2026-01-01T00:00:00Z"), /precedes kickoff/);
  const late = { ...fixture.record, snapshot_at: "2026-10-11T23:00:00Z" };
  assert.throws(() => buildPostmatchValidation(late, fixture.match, evaluatedAt), /after kickoff/);
});
