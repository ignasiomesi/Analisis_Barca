import assert from "node:assert/strict";
import test from "node:test";

import {
  getPendingModels,
  isValidatedRecord,
  matchHasStarted,
  mergeSimulationHistory,
  persistAnalysisSnapshot,
} from "../lib/analysis-snapshot-helpers.mjs";

test("keeps V1 and V1.1 intact while adding new model versions", () => {
  const legacy = { version: "simulation-v1", score: 1 };
  const v11 = { version: "simulation-v1.1", score: 2 };
  const prematch = {
    simulation: v11,
    simulations: {
      "simulation-v1": legacy,
      "simulation-v1.1": v11,
    },
  };
  const additions = {
    "simulation-v1.2": { version: "simulation-v1.2" },
  };
  const capture = { id: "capture-1", statistical: {}, tactical: {} };

  const result = mergeSimulationHistory(prematch, additions, capture);

  assert.equal(result.prematch.simulations["simulation-v1"], legacy);
  assert.equal(result.prematch.simulations["simulation-v1.1"], v11);
  assert.equal(result.prematch.simulation, v11);
  assert.deepEqual(
    result.prematch.predictionInputCaptures["capture-1"],
    capture,
  );
});

test("is idempotent and never replaces an existing prediction", () => {
  const existingPrediction = {
    version: "dixon-coles-v1",
    generatedAt: "2026-09-27T10:00:00.000Z",
  };
  const first = mergeSimulationHistory(
    { simulations: { "dixon-coles-v1": existingPrediction } },
    { "dixon-coles-v1": { version: "dixon-coles-v1", generatedAt: "later" } },
  );
  const repeated = mergeSimulationHistory(
    first.prematch,
    { "dixon-coles-v1": { version: "dixon-coles-v1", generatedAt: "different" } },
  );

  assert.equal(first.changed, false);
  assert.equal(repeated.changed, false);
  assert.equal(repeated.prematch.simulations["dixon-coles-v1"], existingPrediction);
});

test("keeps expected corners and yellow cards inside each new prematch snapshot", () => {
  const prediction = {
    version: "simulation-v1.2",
    expectedCorners: { home: 5.2, away: 3.1, total: 8.3 },
    expectedYellowCards: { home: 1.4, away: 2.2, total: 3.6 },
  };
  const result = mergeSimulationHistory(
    { simulations: {} },
    { "simulation-v1.2": prediction },
  );
  assert.deepEqual(result.prematch.simulations["simulation-v1.2"].expectedCorners, prediction.expectedCorners);
  assert.deepEqual(result.prematch.simulations["simulation-v1.2"].expectedYellowCards, prediction.expectedYellowCards);
});

  test("preserves an unversioned legacy simulation field", () => {
    const legacy = { outcome: "historical" };
    const result = mergeSimulationHistory(
      { simulation: legacy },
      { "dixon-coles-v1": { version: "dixon-coles-v1" } },
    );

    assert.equal(result.prematch.simulation, legacy);
  });

test("reports only absent model versions as pending", () => {
  assert.deepEqual(
    getPendingModels({
      "simulation-v1.2": {},
      "dixon-coles-v1": {},
    }),
    ["recency-poisson-v1", "historical-bootstrap-v1"],
  );
});

test("blocks predictions after kickoff even without a result", () => {
  const now = Date.parse("2026-09-27T12:00:00.000Z");

  assert.equal(
    matchHasStarted({ date: "2026-09-27T11:59:00.000Z", status: "SCHEDULED" }, now),
    true,
  );
  assert.equal(
    matchHasStarted({ date: "2026-09-27T13:00:00.000Z", status: "IN_PLAY" }, now),
    true,
  );
  assert.equal(
    matchHasStarted({ date: "2026-09-27T13:00:00.000Z", status: "SCHEDULED" }, now),
    false,
  );
});

test("preview mode never inserts or updates Supabase", async () => {
  let writes = 0;
  const db = {
    from() {
      return {
        update() {
          writes += 1;
          return this;
        },
        insert() {
          writes += 1;
          return Promise.resolve({ error: null });
        },
        eq() {
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  const result = await persistAnalysisSnapshot({
    db,
    preview: true,
    changed: true,
    existing: { id: 7 },
    prematch: { simulations: {} },
    insertPayload: {},
  });

  assert.deepEqual(result, { written: false, action: "preview" });
  assert.equal(writes, 0);
});

  test("updates existing prematch without changing snapshot_at", async () => {
    let updatePayload;
    const db = {
      from() {
        return {
          update(payload) {
            updatePayload = payload;
            return this;
          },
          eq() {
            return Promise.resolve({ error: null });
          },
        };
      },
    };
    const prematch = { simulations: { "simulation-v1": { version: "simulation-v1" } } };

    const result = await persistAnalysisSnapshot({
      db,
      preview: false,
      changed: true,
      existing: { id: 12, snapshot_at: "2026-09-19T12:00:00.000Z" },
      prematch,
      insertPayload: {},
    });

    assert.deepEqual(result, { written: true, action: "updated" });
    assert.deepEqual(updatePayload, { prematch });
    assert.equal(Object.hasOwn(updatePayload, "snapshot_at"), false);
  });

test("recognizes validated history even when the real score is null", () => {
  assert.equal(
    isValidatedRecord({ resultado_real: null, validado_at: "2026-09-27T12:00:00.000Z" }),
    true,
  );
  assert.equal(
    isValidatedRecord({ resultado_real: null, validacion: { status: "validated" } }),
    true,
  );
  assert.equal(
    isValidatedRecord({ resultado_real: null, validacion: null, validado_at: null }),
    false,
  );
});
