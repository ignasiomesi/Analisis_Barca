import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  aggregateModelPerformance,
  computeEnsembleWeights,
  computeMulticlassBrierScore,
} from "../../src/lib/model-performance.ts";
import { POSTMATCH_MODELS } from "../../src/lib/postmatch-validation.ts";
import { ModelPerformanceSummary } from "../../src/components/ModelPerformanceSummary.tsx";

function buildHistoryRecord({
  id = 1,
  matchId = 100,
  kickoff = "2026-10-10T19:00:00.000Z",
  snapshotAt = "2026-10-10T12:00:00.000Z",
  validatedAt = "2026-10-10T22:00:00.000Z",
  homeGoals = 2,
  awayGoals = 1,
  outcome = "1",
  perModel = {},
} = {}) {
  const simulations = {};
  const models = {};

  for (const version of POSTMATCH_MODELS) {
    const cfg = perModel[version] ?? {};
    const probs = cfg.probs ?? { homeWin: 60, draw: 25, awayWin: 15 };
    const generatedAt = cfg.generatedAt ?? snapshotAt;

    simulations[version] = {
      version,
      generatedAt,
      outcomes: {
        homeWin: { probabilityPct: probs.homeWin },
        draw: { probabilityPct: probs.draw },
        awayWin: { probabilityPct: probs.awayWin },
      },
      mostCommonScorelines: [{ score: "2-1", probabilityPct: 14 }],
      expectedGoals: { home: 1.8, away: 0.9, total: 2.7 },
    };

    models[version] = {
      status: "evaluated",
      generatedAt,
      evaluatedAt: validatedAt,
      outcome: {
        actual: outcome,
        predicted: cfg.predicted !== undefined ? cfg.predicted : ["1"],
        hit: cfg.hit !== undefined ? cfg.hit : outcome === "1",
        realOutcomeProbabilityPct:
          outcome === "1"
            ? probs.homeWin
            : outcome === "X"
              ? probs.draw
              : probs.awayWin,
      },
      exactScore: {
        actual: `${homeGoals}-${awayGoals}`,
        mostLikely: [{ score: "2-1", probabilityPct: 14 }],
        hit: homeGoals === 2 && awayGoals === 1,
        realScoreProbabilityPct: 14,
        probabilityUnavailableReason: null,
      },
      goalsFromMostLikelyScore: { home: null, away: null },
      expectedGoalsVsObserved: {
        home: null,
        away: null,
        total:
          cfg.goalsAbsError === null
            ? null
            : {
                predicted: 2.7,
                actual: homeGoals + awayGoals,
                error: -(cfg.goalsAbsError ?? 0.3),
                absoluteError: cfg.goalsAbsError ?? 0.3,
              },
      },
      expectedCornersVsObserved: {
        home: null,
        away: null,
        total:
          cfg.cornersAbsError === undefined || cfg.cornersAbsError === null
            ? null
            : {
                predicted: 9,
                actual: 9 + cfg.cornersAbsError,
                error: -cfg.cornersAbsError,
                absoluteError: cfg.cornersAbsError,
              },
      },
      expectedYellowCardsVsObserved: {
        home: null,
        away: null,
        total:
          cfg.yellowAbsError === undefined || cfg.yellowAbsError === null
            ? null
            : {
                predicted: 4,
                actual: 4 + cfg.yellowAbsError,
                error: -cfg.yellowAbsError,
                absoluteError: cfg.yellowAbsError,
              },
      },
    };
  }

  return {
    id,
    partido_id: matchId,
    snapshot_at: snapshotAt,
    prematch: {
      nextMatch: { id: matchId, date: kickoff },
      simulations,
    },
    resultado_real: {
      homeGoals,
      awayGoals,
      score: `${homeGoals}-${awayGoals}`,
      outcome,
    },
    validacion: {
      version: "postmatch-validation-v1",
      status: "validated",
      matchId,
      historyId: id,
      snapshotAt,
      evaluatedAt: validatedAt,
      actual: {
        homeGoals,
        awayGoals,
        score: `${homeGoals}-${awayGoals}`,
        outcome,
      },
      models,
    },
    validado_at: validatedAt,
  };
}

test("computeMulticlassBrierScore computes exact multiclass 1X2 Brier score and rejects invalid inputs", () => {
  // (0.6 - 1)^2 + (0.25 - 0)^2 + (0.15 - 0)^2 = 0.16 + 0.0625 + 0.0225 = 0.245
  assert.equal(
    computeMulticlassBrierScore({ homeWin: 60, draw: 25, awayWin: 15 }, "1"),
    0.245
  );
  // (0.6 - 0)^2 + (0.25 - 1)^2 + (0.15 - 0)^2 = 0.36 + 0.5625 + 0.0225 = 0.945
  assert.equal(
    computeMulticlassBrierScore({ homeWin: 60, draw: 25, awayWin: 15 }, "X"),
    0.945
  );
  // Perfect prediction -> 0
  assert.equal(
    computeMulticlassBrierScore({ homeWin: 0, draw: 0, awayWin: 100 }, "2"),
    0
  );
  // Worst possible prediction -> 2
  assert.equal(
    computeMulticlassBrierScore({ homeWin: 100, draw: 0, awayWin: 0 }, "2"),
    2
  );
  // Invalid sum or out-of-range -> null (never 0)
  assert.equal(
    computeMulticlassBrierScore({ homeWin: 50, draw: 20, awayWin: 20 }, "1"),
    null
  );
  assert.equal(
    computeMulticlassBrierScore({ homeWin: -5, draw: 55, awayWin: 50 }, "1"),
    null
  );
});

test("strict null handling preserves independent sample counts n for corners, yellow cards and modal 1X2 ties", () => {
  const match1 = buildHistoryRecord({
    id: 10,
    matchId: 101,
    perModel: {
      "simulation-v1.2": {
        hit: null, // modal tie excluded from hitRate1x2 denominator
        predicted: ["1", "X"],
        goalsAbsError: 0.4,
        cornersAbsError: null,
        yellowAbsError: null,
      },
    },
  });
  const match2 = buildHistoryRecord({
    id: 11,
    matchId: 102,
    perModel: {
      "simulation-v1.2": {
        hit: true,
        goalsAbsError: 0.8,
        cornersAbsError: 1.5,
        yellowAbsError: 0.5,
      },
    },
  });

  const summary = aggregateModelPerformance([match1, match2]);
  const v12 = summary.models["simulation-v1.2"];

  assert.equal(summary.totalValidatedMatches, 2);
  assert.equal(summary.weightingStrategy, "uniform_fallback");
  assert.equal(v12.hitRate1x2.hits, 1);
  assert.equal(v12.hitRate1x2.n, 1);
  assert.equal(v12.hitRate1x2.value, 1);
  assert.equal(v12.maeGoalsTotal.n, 2);
  assert.equal(v12.maeGoalsTotal.value, 0.6);
  assert.equal(v12.maeCornersTotal.n, 1);
  assert.equal(v12.maeCornersTotal.value, 1.5);
  assert.equal(v12.maeYellowCardsTotal.n, 1);
  assert.equal(v12.maeYellowCardsTotal.value, 0.5);

  // Other models had no corners/yellow errors in either match -> value null, n 0 (never 0)
  const dc = summary.models["dixon-coles-v1"];
  assert.equal(dc.maeCornersTotal.value, null);
  assert.equal(dc.maeCornersTotal.n, 0);
  assert.equal(dc.maeYellowCardsTotal.value, null);
  assert.equal(dc.maeYellowCardsTotal.n, 0);
});

test("deduplicates by partido_id keeping the latest validation and discards post-kickoff snapshots", () => {
  const olderSameMatch = buildHistoryRecord({
    id: 1,
    matchId: 200,
    validatedAt: "2026-10-10T21:00:00.000Z",
    perModel: { "simulation-v1.2": { hit: false, goalsAbsError: 2.0 } },
  });
  const newerSameMatch = buildHistoryRecord({
    id: 2,
    matchId: 200,
    validatedAt: "2026-10-10T23:00:00.000Z",
    perModel: { "simulation-v1.2": { hit: true, goalsAbsError: 0.5 } },
  });
  const postKickoffSnapshot = buildHistoryRecord({
    id: 3,
    matchId: 201,
    kickoff: "2026-10-11T19:00:00.000Z",
    snapshotAt: "2026-10-11T19:05:00.000Z", // after kickoff -> must be ignored
  });
  const postKickoffModelGen = buildHistoryRecord({
    id: 4,
    matchId: 202,
    kickoff: "2026-10-12T19:00:00.000Z",
    snapshotAt: "2026-10-12T10:00:00.000Z",
    perModel: {
      "dixon-coles-v1": { generatedAt: "2026-10-12T19:01:00.000Z" },
    },
  });

  const summary = aggregateModelPerformance([
    olderSameMatch,
    newerSameMatch,
    postKickoffSnapshot,
    postKickoffModelGen,
  ]);

  assert.equal(summary.totalValidatedMatches, 1);
  assert.equal(summary.latestValidatedAt, "2026-10-10T23:00:00.000Z");
  assert.equal(summary.models["simulation-v1.2"].hitRate1x2.hits, 1);
  assert.equal(summary.models["simulation-v1.2"].maeGoalsTotal.value, 0.5);
});

test("weights transition from uniform_fallback (n < 3) to inverse_brier (n >= 3) summing to 1", () => {
  const belowThreshold = computeEnsembleWeights({
    "simulation-v1.2": { value: 0.2, n: 2 },
    "dixon-coles-v1": { value: 0.4, n: 3 },
    "recency-poisson-v1": { value: 0.5, n: 3 },
    "historical-bootstrap-v1": { value: 0.6, n: 3 },
  });
  assert.equal(belowThreshold.strategy, "uniform_fallback");
  for (const version of POSTMATCH_MODELS) {
    assert.equal(belowThreshold.weights[version], 0.25);
  }

  const records = [301, 302, 303].map((matchId, idx) =>
    buildHistoryRecord({
      id: 30 + idx,
      matchId,
      outcome: "1",
      perModel: {
        // Better calibrated model (lower Brier)
        "simulation-v1.2": { probs: { homeWin: 80, draw: 10, awayWin: 10 } },
        "dixon-coles-v1": { probs: { homeWin: 60, draw: 20, awayWin: 20 } },
        "recency-poisson-v1": { probs: { homeWin: 40, draw: 30, awayWin: 30 } },
        "historical-bootstrap-v1": {
          probs: { homeWin: 20, draw: 40, awayWin: 40 },
        },
      },
    })
  );

  const summary = aggregateModelPerformance(records);
  assert.equal(summary.totalValidatedMatches, 3);
  assert.equal(summary.weightingStrategy, "inverse_brier");

  const wV12 = summary.models["simulation-v1.2"].suggestedWeight;
  const wDC = summary.models["dixon-coles-v1"].suggestedWeight;
  const wRP = summary.models["recency-poisson-v1"].suggestedWeight;
  const wHB = summary.models["historical-bootstrap-v1"].suggestedWeight;

  assert.ok(wV12 > wDC && wDC > wRP && wRP > wHB);
  assert.ok(Math.abs(wV12 + wDC + wRP + wHB - 1) < 1e-6);
});

test("ModelPerformanceSummary renders empty state and populated comparison table without emojis", () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(ModelPerformanceSummary, { performance: null })
  );
  assert.match(emptyHtml, /Rendimiento hist.rico de modelos/);
  assert.match(emptyHtml, /Todav.a no hay partidos finalizados/);

  const populated = aggregateModelPerformance([
    buildHistoryRecord({ id: 1, matchId: 401 }),
    buildHistoryRecord({ id: 2, matchId: 402 }),
    buildHistoryRecord({ id: 3, matchId: 403 }),
  ]);

  const html = renderToStaticMarkup(
    React.createElement(ModelPerformanceSummary, { performance: populated })
  );
  assert.match(html, /Estrategia: inverse_brier/);
  assert.match(html, /Partidos validados pre-kickoff:/);
  for (const version of POSTMATCH_MODELS) {
    assert.ok(html.includes(version), `missing model row: ${version}`);
  }
  assert.match(html, /Brier Score/);
  assert.match(html, /MAE Goles/);
  assert.match(html, /MAE C.rners/);
  assert.match(html, /MAE Amarillas/);
  assert.match(html, /Peso ensamble/);
  assert.match(html, /N\/D/);
});
