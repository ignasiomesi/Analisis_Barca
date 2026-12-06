import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { evaluateFrozenSnapshot } from "../lib/postmatch-evaluation.mjs";
import { readPostmatchPreview } from "../lib/postmatch-preview.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/postmatch-barcelona-getafe-99.json", import.meta.url), "utf8"));
const version = "simulation-v1.2";

function synthetic(home = 1, away = 2) {
  return {
    match: { id: 7, fecha: "2026-01-10T20:00:00Z", estado: "FINISHED", goles_local: home, goles_visitante: away },
    record: { id: 8, partido_id: 7, snapshot_at: "2026-01-09T20:00:00Z", prematch: { simulations: {
      [version]: { version, outcomes: { homeWin: { probabilityPct: 20 }, draw: { probabilityPct: 25 }, awayWin: { probabilityPct: 55 } },
        expectedGoals: { home: 0.8, away: 2.2 },
        mostCommonScorelines: [{ score: "1-2", probabilityPct: 30 }, { score: "0-2", probabilityPct: 20 }] },
    } } },
  };
}

test("generic away victory, exact score and per-side errors use home/away orientation", () => {
  const { record, match } = synthetic();
  const result = evaluateFrozenSnapshot(record, match).models[version];
  assert.deepEqual(result.outcome, { actual: "2", predicted: ["2"], hit: true, realOutcomeProbabilityPct: 55 });
  assert.equal(result.exactScore.hit, true);
  assert.equal(result.exactScore.realScoreProbabilityPct, 30);
  assert.deepEqual(result.goalsFromMostLikelyScore.home, { predicted: 1, actual: 1, error: 0, absoluteError: 0 });
  assert.deepEqual(result.expectedGoalsVsObserved.home, { predicted: 0.8, actual: 1, error: -0.2, absoluteError: 0.2 });
  assert.deepEqual(result.expectedGoalsVsObserved.away, { predicted: 2.2, actual: 2, error: 0.2, absoluteError: 0.2 });
  assert.equal(result.expectedGoalsVsObserved.total, null); // no inferred total
});

test("corners and yellow cards are evaluated only when both the snapshot and actual stats provide them", () => {
  const { record, match } = synthetic();
  record.prematch.simulations[version].expectedCorners = { home: 5.5, away: 3, total: 8.5 };
  record.prematch.simulations[version].expectedYellowCards = { home: 1.25, away: 2.5, total: 3.75 };
  const result = evaluateFrozenSnapshot(record, match, {
    corners_local: 7,
    corners_visitante: 2,
    amarillas_local: 1,
    amarillas_visitante: 4,
  });
  assert.deepEqual(result.actual.corners, { home: 7, away: 2 });
  assert.deepEqual(result.actual.yellowCards, { home: 1, away: 4 });
  assert.deepEqual(result.models[version].expectedCornersVsObserved.home, { predicted: 5.5, actual: 7, error: -1.5, absoluteError: 1.5 });
  assert.deepEqual(result.models[version].expectedCornersVsObserved.away, { predicted: 3, actual: 2, error: 1, absoluteError: 1 });
  assert.deepEqual(result.models[version].expectedYellowCardsVsObserved.home, { predicted: 1.25, actual: 1, error: 0.25, absoluteError: 0.25 });
  assert.deepEqual(result.models[version].expectedYellowCardsVsObserved.away, { predicted: 2.5, actual: 4, error: -1.5, absoluteError: 1.5 });
});

test("draw and zero goals remain valid actual data", () => {
  const { record, match } = synthetic(0, 0);
  const result = evaluateFrozenSnapshot(record, match);
  assert.equal(result.actual.outcome, "X");
  assert.equal(result.models[version].outcome.realOutcomeProbabilityPct, 25);
  assert.equal(result.models[version].outcome.hit, false);
});

test("unlisted actual score is unknown rather than zero; examples and lambdas are never used", () => {
  const { record, match } = synthetic(4, 4);
  const p = record.prematch.simulations[version];
  p.examples = [{ homeGoals: 4, awayGoals: 4 }];
  p.parameters = { homeGoalLambda: 4, awayGoalLambda: 4 };
  const result = evaluateFrozenSnapshot(record, match).models[version];
  assert.equal(result.exactScore.realScoreProbabilityPct, null);
  assert.match(result.exactScore.probabilityUnavailableReason, /absent/);
});

test("missing model fields stay unavailable, including null expected goals", () => {
  const { record, match } = synthetic();
  record.prematch.simulations[version] = { version, expectedGoals: { home: null, away: 0 } };
  const result = evaluateFrozenSnapshot(record, match);
  assert.equal(result.models["dixon-coles-v1"].status, "missing");
  assert.equal(result.models[version].outcome.predicted, null);
  assert.equal(result.models[version].outcome.hit, null);
  assert.equal(result.models[version].expectedGoalsVsObserved.home, null);
  assert.equal(result.models[version].expectedGoalsVsObserved.away.predicted, 0);
  assert.equal(result.models[version].exactScore.hit, null);
});

test("equal modes are retained without assigning arbitrary hits or modal goals", () => {
  const { record, match } = synthetic();
  const p = record.prematch.simulations[version];
  p.outcomes = { homeWin: { probabilityPct: 45 }, draw: { probabilityPct: 10 }, awayWin: { probabilityPct: 45 } };
  p.mostCommonScorelines[1].probabilityPct = 30;
  const model = evaluateFrozenSnapshot(record, match).models[version];
  assert.deepEqual(model.outcome.predicted, ["1", "2"]);
  assert.equal(model.outcome.hit, null);
  assert.equal(model.exactScore.mostLikely.length, 2);
  assert.equal(model.exactScore.hit, null);
  assert.equal(model.goalsFromMostLikelyScore.home, null);
  match.goles_local = 3;
  match.goles_visitante = 3;
  const missed = evaluateFrozenSnapshot(record, match).models[version];
  assert.equal(missed.outcome.hit, false);
  assert.equal(missed.exactScore.hit, false);
});

test("negative or nonnumeric probabilities and means do not become metrics", () => {
  const { record, match } = synthetic();
  const p = record.prematch.simulations[version];
  p.outcomes.awayWin.probabilityPct = 101;
  p.expectedGoals = { home: "2", away: -1, total: NaN };
  assert.equal(evaluateFrozenSnapshot(record, match).models[version].outcome.realOutcomeProbabilityPct, null);
  assert.deepEqual(evaluateFrozenSnapshot(record, match).models[version].expectedGoalsVsObserved, { home: null, away: null, total: null });
});

test("unfinished matches and missing/invalid actual goals are rejected", () => {
  for (const changes of [{ estado: "SCHEDULED" }, { goles_local: null }, { goles_visitante: -1 }, { goles_local: 1.5 }]) {
    const { record, match } = synthetic();
    assert.throws(() => evaluateFrozenSnapshot(record, { ...match, ...changes }), /completed match/);
  }
});

test("mismatched IDs or team orientation cannot be evaluated", () => {
  const { record, match } = synthetic();
  assert.throws(() => evaluateFrozenSnapshot(record, { ...match, id: 10 }), /IDs/);
  record.prematch.nextMatch = { id: 10 };
  assert.throws(() => evaluateFrozenSnapshot(record, match), /another match/);
  delete record.prematch.nextMatch;
  record.prematch.simulations[version].match = { id: match.id, home: { id: 30 }, away: { id: 20 } };
  assert.equal(evaluateFrozenSnapshot(record, { ...match, equipo_local_id: 20, equipo_visitante_id: 30 }).models[version].status, "invalid");
});

test("post-kickoff and untraceable predictions are unavailable, never regenerated", () => {
  const { record, match } = synthetic();
  for (const time of [match.fecha, "2026-01-11T20:00:00Z", "invalid"]) {
    record.prematch.simulations[version].generatedAt = time;
    assert.equal(evaluateFrozenSnapshot(record, match).models[version].status, "invalid");
  }
});

function deepFreeze(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

test("saved Barcelona-Getafe snapshot evaluates four models without mutation", () => {
  const input = deepFreeze(structuredClone(fixture));
  const before = JSON.stringify(input);
  const result = evaluateFrozenSnapshot(input.record, input.match);
  assert.deepEqual(result.actual, { homeGoals: 3, awayGoals: 0, score: "3-0", outcome: "1" });
  const expected = {
    "simulation-v1.2": [71.96, 9.34, 2.43, 0.86],
    "dixon-coles-v1": [70.56, 9.33, 2.38, 0.85],
    "recency-poisson-v1": [72.06, 9.16, 2.51, 0.91],
    "historical-bootstrap-v1": [59.27, null, 1.86, 0.9],
  };
  for (const [key, [outcomePct, scorePct, home, away]] of Object.entries(expected)) {
    const model = result.models[key];
    assert.equal(model.status, "evaluated");
    assert.equal(model.outcome.hit, true);
    assert.equal(model.outcome.realOutcomeProbabilityPct, outcomePct);
    assert.equal(model.exactScore.realScoreProbabilityPct, scorePct);
    assert.equal(model.expectedGoalsVsObserved.home.predicted, home);
    assert.equal(model.expectedGoalsVsObserved.away.predicted, away);
  }
  assert.equal(result.models["recency-poisson-v1"].exactScore.hit, false);
  assert.equal(result.models["simulation-v1.2"].exactScore.hit, false);
  assert.equal(result.models["historical-bootstrap-v1"].exactScore.mostLikely[0].score, "1-0");
  assert.equal(result.models["simulation-v1.2"].expectedCornersVsObserved.home, null);
  assert.equal(result.models["simulation-v1.2"].expectedYellowCardsVsObserved.away, null);
  assert.equal(result.actual.corners, undefined);
  assert.equal(result.actual.yellowCards, undefined);
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(evaluateFrozenSnapshot(input.record, input.match), result);
});

function readOnlyDb({ history = [fixture.record], error = null } = {}) {
  const calls = [];
  const data = { partidos: fixture.match, analisis_historial: history, analisis_partidos: [], estadisticas_partido: [] };
  return {
    calls,
    from(table) {
      const query = {
        select(columns) { calls.push({ table, columns }); return this; },
        eq() { return this; }, order() { return this; }, maybeSingle() { return this; },
        then(resolve, reject) { return Promise.resolve({ data: data[table], error }).then(resolve, reject); },
      };
      return query; // deliberately no insert, update, delete, upsert or RPC
    },
  };
}

test("preview reads only stored data, preserves validation and evaluates snapshots separately", async () => {
  const second = structuredClone(fixture.record);
  second.id = 2;
  second.prematch.simulations[version].expectedGoals.home = 1;
  const db = readOnlyDb({ history: [fixture.record, second] });
  const result = await readPostmatchPreview(db, 99);
  assert.equal(result.preview, true);
  assert.equal(db.calls.length, 4);
  assert.equal(result.snapshots.length, 2);
  assert.equal(result.snapshots[0].evaluation.models[version].expectedGoalsVsObserved.home.predicted, 2.43);
  assert.equal(result.snapshots[1].evaluation.models[version].expectedGoalsVsObserved.home.predicted, 1);
  assert.deepEqual(result.snapshots[0].storedValidation, { resultado_real: null, validacion: null, validado_at: null });
});

test("preview rejects bad ID, read failure and missing historical snapshot", async () => {
  await assert.rejects(readPostmatchPreview(readOnlyDb(), -1), /Invalid match/);
  await assert.rejects(readPostmatchPreview(readOnlyDb({ error: { message: "denied" } }), 99), /Supabase read: denied/);
  await assert.rejects(readPostmatchPreview(readOnlyDb({ history: [] }), 99), /No frozen snapshots/);
});
