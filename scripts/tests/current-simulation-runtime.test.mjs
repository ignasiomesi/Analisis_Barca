import assert from "node:assert/strict";
import test from "node:test";

import { simulateMatchV12 } from "../../src/lib/simulation/match-simulator-v1-2.ts";
import { simulateMatchDixonColes } from "../../src/lib/simulation/dixon-coles-simulator.ts";
import { simulateMatchRecencyPoisson } from "../../src/lib/simulation/recency-poisson-simulator.ts";
import { simulateMatchBootstrap } from "../../src/lib/simulation/bootstrap-simulator.ts";

const metric = value => ({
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
  const series = [
    { goalsFor: values[0], goalsAgainst: values[1] },
    { goalsFor: values[1], goalsAgainst: values[0] },
  ];
  const window = statisticalWindow(...values.slice(0, 4));

  return {
    team: { id, nombre },
    contextualVenue: id === 1 ? "home" : "away",
    series,
    overall: {
      windows: { 5: window, 10: window, 20: window },
    },
    contextual: {
      windows: { 5: window, 10: window, 20: window },
    },
  };
}

function createAnalysis() {
  return {
    version: 1,
    nextMatch: {
      id: 9001,
      date: "2026-10-10T16:30:00.000Z",
      home: { id: 1, nombre: "Barcelona" },
      away: { id: 2, nombre: "Rival" },
      competition: { id: 140, nombre: "La Liga" },
    },
    barcelona: statisticalTeam(1, "Barcelona", [2.5, 0.8, 7, 1.5]),
    rival: statisticalTeam(2, "Rival", [1.1, 1.6, 4, 2.4]),
  };
}

function tacticalPlayer(id, name) {
  const playerMetrics = Object.fromEntries(
    [
      "goalsPer90",
      "shotsOnTargetPer90",
      "shotsPer90",
      "assistsPer90",
      "keyPassesPer90",
      "chancesCreatedPer90",
      "yellowCardsPer90",
      "foulsPer90",
      "duelsPer90",
    ].map(key => [key, metric(0.2)]),
  );
  const playerWindow = {
    minutes: 1_800,
    metrics: playerMetrics,
  };

  return {
    player: { id, name, position: "Forward" },
    windows: {
      last5: playerWindow,
      last10: playerWindow,
      last20: playerWindow,
    },
  };
}

function createTacticalAnalysis() {
  return {
    teamA: {
      id: 1,
      name: "Barcelona",
      players: [tacticalPlayer(101, "Home Player")],
      selectedRoles: { 101: "forward" },
    },
    teamB: {
      id: 2,
      name: "Rival",
      players: [tacticalPlayer(201, "Away Player")],
      selectedRoles: { 201: "forward" },
    },
  };
}

test("all four current models execute in Node with their real version IDs", () => {
  const analysis = createAnalysis();
  const tacticalAnalysis = createTacticalAnalysis();
  const outputs = [
    simulateMatchV12(analysis, tacticalAnalysis, 1_000),
    simulateMatchDixonColes(analysis, 1_000),
    simulateMatchRecencyPoisson(analysis, 1_000),
    simulateMatchBootstrap(analysis, 1_000),
  ];

  assert.deepEqual(
    outputs.map(output => output.version),
    [
      "simulation-v1.2",
      "dixon-coles-v1",
      "recency-poisson-v1",
      "historical-bootstrap-v1",
    ],
  );
  assert.ok(outputs.every(output => output.iterations === 1_000));
  assert.ok(outputs.every(output => output.expectedCorners && output.expectedYellowCards));
});
