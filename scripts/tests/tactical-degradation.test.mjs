import test from "node:test";
import assert from "node:assert/strict";
import { loadOptionalTacticalAnalysis } from "../../src/lib/tactics/safe-tactical-analysis.ts";
import { simulateMatchV12 } from "../../src/lib/simulation/match-simulator-v1-2.ts";

const metric = (value) => ({
  value,
  sampleSize: 20,
  coveragePct: 100,
  reliability: "sufficient_coverage",
  sampleQuality: "strong",
});

function statisticalWindow(goalsFor, goalsAgainst, corners, yellowCards) {
  return {
    sampleSize: 20,
    sampleQuality: "strong",
    metrics: {
      goalsForAverage: metric(goalsFor),
      goalsAgainstAverage: metric(goalsAgainst),
      cornersAverage: metric(corners),
      yellowCardsAverage: metric(yellowCards),
    },
  };
}

function statisticalTeam(id, nombre, values) {
  const window = statisticalWindow(...values);
  return {
    team: { id, nombre },
    contextualVenue: id === 1 ? "home" : "away",
    series: [
      { goalsFor: values[0], goalsAgainst: values[1] },
      { goalsFor: values[1], goalsAgainst: values[0] },
    ],
    overall: { windows: { 5: window, 10: window, 20: window } },
    contextual: { windows: { 5: window, 10: window, 20: window } },
  };
}

function createAnalysis() {
  return {
    version: 1,
    nextMatch: {
      id: 9001,
      date: "2026-12-15T20:00:00.000Z",
      home: { id: 1, nombre: "FC Barcelona" },
      away: { id: 2, nombre: "Manchester City" },
      competition: { id: 2, nombre: "UEFA Champions League" },
    },
    barcelona: statisticalTeam(1, "FC Barcelona", [2.4, 0.9, 6.5, 1.6]),
    rival: statisticalTeam(2, "Manchester City", [2.1, 1.0, 6.2, 1.4]),
  };
}

test("loadOptionalTacticalAnalysis degrades safely when rival Player Records are missing", async () => {
  const result = await loadOptionalTacticalAnalysis(async () => {
    throw new Error("No existen Player Records para Manchester City.");
  });

  assert.equal(result.analysis, null);
  assert.equal(
    result.unavailableReason,
    "No existen Player Records para Manchester City."
  );
});

test("simulateMatchV12 completes cleanly without throwing when tacticalAnalysis is null", () => {
  const analysis = createAnalysis();
  const sim = simulateMatchV12(analysis, null, 1_000);

  assert.equal(sim.version, "simulation-v1.2");
  assert.equal(sim.iterations, 1_000);
  assert.equal(sim.methodology.playerEvents.enabled, false);
  assert.equal(sim.eventModel.home.players, 0);
  assert.equal(sim.eventModel.away.players, 0);
  assert.ok(Array.isArray(sim.examples) && sim.examples.length > 0);
  assert.ok(
    sim.examples.every(
      (example) => Array.isArray(example.events) && example.events.length === 0
    )
  );
});
