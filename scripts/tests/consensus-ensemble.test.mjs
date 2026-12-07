import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWeightedConsensusSimulation,
  CONSENSUS_MODEL_VERSION,
} from "../../src/lib/simulation/consensus-ensemble.ts";

function makeSim(version, overrides = {}) {
  return {
    version,
    match: {
      id: 500,
      date: "2026-12-20T20:00:00.000Z",
      home: { id: 1, nombre: "FC Barcelona" },
      away: { id: 2, nombre: "Manchester City" },
      competition: { id: 2, nombre: "UEFA Champions League" },
    },
    outcomes: {
      homeWin: { probabilityPct: 50 },
      draw: { probabilityPct: 25 },
      awayWin: { probabilityPct: 25 },
    },
    expectedGoals: { home: 2.0, away: 1.2, total: 3.2 },
    expectedCorners: { home: 6.0, away: 4.0, total: 10.0 },
    expectedYellowCards: { home: 1.5, away: 2.0, total: 3.5 },
    mostCommonScorelines: [
      { score: "2-1", probabilityPct: 12 },
      { score: "1-1", probabilityPct: 10 },
    ],
    ...overrides,
  };
}

function makeSet(overrides = {}) {
  return {
    v12: makeSim("simulation-v1.2", overrides.v12),
    dixonColes: makeSim("dixon-coles-v1", overrides.dixonColes),
    recencyPoisson: makeSim("recency-poisson-v1", overrides.recencyPoisson),
    bootstrap: makeSim("historical-bootstrap-v1", overrides.bootstrap),
  };
}

test("applies uniform 0.25 weights when HistoricalModelPerformance is null", () => {
  const sims = makeSet({
    v12: {
      outcomes: { homeWin: { probabilityPct: 60 }, draw: { probabilityPct: 20 }, awayWin: { probabilityPct: 20 } },
      expectedGoals: { home: 2.4, away: 1.0, total: 3.4 },
    },
    dixonColes: {
      outcomes: { homeWin: { probabilityPct: 52 }, draw: { probabilityPct: 28 }, awayWin: { probabilityPct: 20 } },
      expectedGoals: { home: 2.0, away: 1.0, total: 3.0 },
    },
    recencyPoisson: {
      outcomes: { homeWin: { probabilityPct: 48 }, draw: { probabilityPct: 24 }, awayWin: { probabilityPct: 28 } },
      expectedGoals: { home: 1.8, away: 1.4, total: 3.2 },
    },
    bootstrap: {
      outcomes: { homeWin: { probabilityPct: 40 }, draw: { probabilityPct: 28 }, awayWin: { probabilityPct: 32 } },
      expectedGoals: { home: 1.8, away: 1.4, total: 3.2 },
    },
  });

  const consensus = buildWeightedConsensusSimulation(sims, null);

  assert.equal(consensus.version, CONSENSUS_MODEL_VERSION);
  assert.equal(consensus.weightingStrategy, "uniform_fallback");
  assert.deepEqual(consensus.weights, {
    "simulation-v1.2": 0.25,
    "dixon-coles-v1": 0.25,
    "recency-poisson-v1": 0.25,
    "historical-bootstrap-v1": 0.25,
  });
  assert.equal(consensus.outcomes.homeWin.probabilityPct, 50);
  assert.equal(consensus.outcomes.draw.probabilityPct, 25);
  assert.equal(consensus.outcomes.awayWin.probabilityPct, 25);
  assert.equal(consensus.expectedGoals.home, 2.0);
  assert.equal(consensus.expectedGoals.away, 1.2);
  assert.equal(consensus.expectedGoals.total, 3.2);
});

test("applies inverse_brier dynamic weights and guarantees 1X2 sum equals exactly 100.0%", () => {
  const sims = makeSet({
    v12: {
      outcomes: { homeWin: { probabilityPct: 70.1 }, draw: { probabilityPct: 19.9 }, awayWin: { probabilityPct: 10.0 } },
      expectedGoals: { home: 2.5, away: 0.8, total: 3.3 },
    },
    dixonColes: {
      outcomes: { homeWin: { probabilityPct: 55.2 }, draw: { probabilityPct: 24.4 }, awayWin: { probabilityPct: 20.4 } },
      expectedGoals: { home: 2.0, away: 1.1, total: 3.1 },
    },
    recencyPoisson: {
      outcomes: { homeWin: { probabilityPct: 45.3 }, draw: { probabilityPct: 27.3 }, awayWin: { probabilityPct: 27.4 } },
      expectedGoals: { home: 1.7, away: 1.3, total: 3.0 },
    },
    bootstrap: {
      outcomes: { homeWin: { probabilityPct: 33.3 }, draw: { probabilityPct: 33.3 }, awayWin: { probabilityPct: 33.4 } },
      expectedGoals: { home: 1.5, away: 1.5, total: 3.0 },
    },
  });

  const performance = {
    totalValidatedMatches: 5,
    minSampleForWeighting: 3,
    weightingStrategy: "inverse_brier",
    latestValidatedAt: "2026-12-01T22:00:00.000Z",
    models: {
      "simulation-v1.2": { suggestedWeight: 0.5 },
      "dixon-coles-v1": { suggestedWeight: 0.25 },
      "recency-poisson-v1": { suggestedWeight: 0.15 },
      "historical-bootstrap-v1": { suggestedWeight: 0.1 },
    },
  };

  const consensus = buildWeightedConsensusSimulation(sims, performance);
  const sum1x2 =
    Math.round(
      (consensus.outcomes.homeWin.probabilityPct +
        consensus.outcomes.draw.probabilityPct +
        consensus.outcomes.awayWin.probabilityPct) *
        10
    ) / 10;

  assert.equal(consensus.weightingStrategy, "inverse_brier");
  assert.equal(consensus.validatedMatches, 5);
  assert.equal(sum1x2, 100);
  // Weighted homeWin is pulled upward toward v12 (0.5 * 70.1 + 0.25 * 55.2 + 0.15 * 45.3 + 0.1 * 33.3 = 58.975 -> 59.0)
  assert.equal(consensus.outcomes.homeWin.probabilityPct, 59);
  assert.deepEqual(consensus.spread1x2.homeWin, { min: 33.3, max: 70.1, spread: 36.8 });
  assert.deepEqual(consensus.spread1x2.draw, { min: 19.9, max: 33.3, spread: 13.4 });
  assert.deepEqual(consensus.spread1x2.awayWin, { min: 10.0, max: 33.4, spread: 23.4 });
});

test("combines exact scorelines by model weight and sorts descending", () => {
  const sims = makeSet({
    v12: { mostCommonScorelines: [{ score: "2-1", probabilityPct: 16 }, { score: "2-0", probabilityPct: 12 }] },
    dixonColes: { mostCommonScorelines: [{ score: "1-1", probabilityPct: 14 }, { score: "2-1", probabilityPct: 10 }] },
    recencyPoisson: { mostCommonScorelines: [{ score: "2-1", probabilityPct: 14 }, { score: "3-1", probabilityPct: 8 }] },
    bootstrap: { mostCommonScorelines: [{ score: "1-0", probabilityPct: 12 }, { score: "2-1", probabilityPct: 8 }] },
  });

  const consensus = buildWeightedConsensusSimulation(sims, null);

  // 2-1: 0.25 * (16 + 10 + 14 + 8) = 12.0%
  assert.equal(consensus.mostCommonScorelines[0].score, "2-1");
  assert.equal(consensus.mostCommonScorelines[0].probabilityPct, 12);
  // 1-1: 0.25 * 14 = 3.5%
  assert.equal(consensus.mostCommonScorelines[1].score, "1-1");
  assert.equal(consensus.mostCommonScorelines[1].probabilityPct, 3.5);
});

test("preserves strict null in corners/yellow cards when unavailable and renormalizes weights over available models", () => {
  const allMissing = makeSet({
    v12: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
    dixonColes: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
    recencyPoisson: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
    bootstrap: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
  });

  const noneAvailable = buildWeightedConsensusSimulation(allMissing, null);
  assert.deepEqual(noneAvailable.expectedCorners, { home: null, away: null, total: null });
  assert.deepEqual(noneAvailable.expectedYellowCards, { home: null, away: null, total: null });

  const partial = makeSet({
    v12: { expectedCorners: { home: 8.0, away: 4.0, total: 12.0 }, expectedYellowCards: { home: 2.0, away: 2.0, total: 4.0 } },
    dixonColes: { expectedCorners: { home: 4.0, away: 2.0, total: 6.0 }, expectedYellowCards: { home: null, away: null, total: null } },
    recencyPoisson: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
    bootstrap: { expectedCorners: { home: null, away: null, total: null }, expectedYellowCards: { home: null, away: null, total: null } },
  });

  const partialConsensus = buildWeightedConsensusSimulation(partial, null);
  // Only v12 (0.25) and dixonColes (0.25) have corners -> renormalized 50/50 -> (8+4)/2 = 6.0
  assert.deepEqual(partialConsensus.expectedCorners, { home: 6.0, away: 3.0, total: 9.0 });
  // Only v12 has yellow cards -> renormalized 100% -> 2.0 / 2.0 / 4.0
  assert.deepEqual(partialConsensus.expectedYellowCards, { home: 2.0, away: 2.0, total: 4.0 });
});
