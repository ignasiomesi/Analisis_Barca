import type {
  EnsembleWeightingStrategy,
  HistoricalModelPerformance,
  PostmatchModelVersion,
} from "@/types/model-performance";

export const CONSENSUS_MODEL_VERSION = "weighted-consensus-v1" as const;

export type ConsensusInputSimulation = {
  version: string;
  match: {
    id: number;
    date: string;
    home: { id: number; nombre: string };
    away: { id: number; nombre: string };
    competition: { id?: number; nombre: string };
  };
  outcomes: {
    homeWin: { probabilityPct: number };
    draw: { probabilityPct: number };
    awayWin: { probabilityPct: number };
  };
  expectedGoals: {
    home: number;
    away: number;
    total: number;
  };
  expectedCorners?: {
    home: number | null;
    away: number | null;
    total: number | null;
  };
  expectedYellowCards?: {
    home: number | null;
    away: number | null;
    total: number | null;
  };
  mostCommonScorelines?: {
    score: string;
    probabilityPct: number;
  }[];
};

export type ConsensusSimulationSet = {
  v12: ConsensusInputSimulation;
  dixonColes: ConsensusInputSimulation;
  recencyPoisson: ConsensusInputSimulation;
  bootstrap: ConsensusInputSimulation;
};

export type ConsensusSpreadMetric = {
  min: number;
  max: number;
  spread: number;
};

export type WeightedConsensusSimulation = {
  version: typeof CONSENSUS_MODEL_VERSION;
  match: ConsensusInputSimulation["match"];
  weightingStrategy: EnsembleWeightingStrategy;
  validatedMatches: number;
  minSampleForWeighting: number;
  weights: Record<PostmatchModelVersion, number>;
  outcomes: {
    homeWin: { probabilityPct: number };
    draw: { probabilityPct: number };
    awayWin: { probabilityPct: number };
  };
  spread1x2: {
    homeWin: ConsensusSpreadMetric;
    draw: ConsensusSpreadMetric;
    awayWin: ConsensusSpreadMetric;
  };
  expectedGoals: {
    home: number;
    away: number;
    total: number;
  };
  expectedCorners: {
    home: number | null;
    away: number | null;
    total: number | null;
  };
  expectedYellowCards: {
    home: number | null;
    away: number | null;
    total: number | null;
  };
  mostCommonScorelines: {
    score: string;
    probabilityPct: number;
  }[];
};

const MODEL_ENTRIES: {
  key: keyof ConsensusSimulationSet;
  version: PostmatchModelVersion;
}[] = [
  { key: "v12", version: "simulation-v1.2" },
  { key: "dixonColes", version: "dixon-coles-v1" },
  { key: "recencyPoisson", version: "recency-poisson-v1" },
  { key: "bootstrap", version: "historical-bootstrap-v1" },
];

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isNonNegativeFinite = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0;

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function resolveWeights(
  performance: HistoricalModelPerformance | null | undefined
): {
  strategy: EnsembleWeightingStrategy;
  weights: Record<PostmatchModelVersion, number>;
  validatedMatches: number;
  minSampleForWeighting: number;
} {
  const uniformWeight = 0.25;
  const fallbackWeights: Record<PostmatchModelVersion, number> = {
    "simulation-v1.2": uniformWeight,
    "dixon-coles-v1": uniformWeight,
    "recency-poisson-v1": uniformWeight,
    "historical-bootstrap-v1": uniformWeight,
  };

  if (!performance) {
    return {
      strategy: "uniform_fallback",
      weights: fallbackWeights,
      validatedMatches: 0,
      minSampleForWeighting: 3,
    };
  }

  const rawValues = MODEL_ENTRIES.map(
    ({ version }) => performance.models?.[version]?.suggestedWeight
  );

  if (!rawValues.every(isNonNegativeFinite)) {
    return {
      strategy: "uniform_fallback",
      weights: fallbackWeights,
      validatedMatches: performance.totalValidatedMatches ?? 0,
      minSampleForWeighting: performance.minSampleForWeighting ?? 3,
    };
  }

  const sum = rawValues.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) {
    return {
      strategy: "uniform_fallback",
      weights: fallbackWeights,
      validatedMatches: performance.totalValidatedMatches ?? 0,
      minSampleForWeighting: performance.minSampleForWeighting ?? 3,
    };
  }

  const weights = {} as Record<PostmatchModelVersion, number>;
  for (let i = 0; i < MODEL_ENTRIES.length; i++) {
    weights[MODEL_ENTRIES[i].version] = round(rawValues[i] / sum, 6);
  }

  return {
    strategy: performance.weightingStrategy,
    weights,
    validatedMatches: performance.totalValidatedMatches,
    minSampleForWeighting: performance.minSampleForWeighting,
  };
}

/**
 * Redondea un vector de porcentajes a 1 decimal garantizando suma exacta 100.0
 * mediante el método del residuo mayor (largest remainder).
 */
function roundPercentagesTo100(values: [number, number, number]): [number, number, number] {
  const total = values[0] + values[1] + values[2];
  const normalized =
    total > 0
      ? values.map((v) => (v / total) * 100)
      : [33.3333, 33.3333, 33.3333];

  const scaled = normalized.map((v) => v * 10);
  const floored = scaled.map((v) => Math.floor(v));
  const remainders = scaled.map((v, idx) => ({
    idx,
    rem: v - floored[idx],
  }));

  let missingTenths = 1000 - floored.reduce((acc, v) => acc + v, 0);
  remainders.sort((a, b) => b.rem - a.rem || a.idx - b.idx);

  for (let i = 0; i < missingTenths; i++) {
    floored[remainders[i % remainders.length].idx] += 1;
  }

  return [floored[0] / 10, floored[1] / 10, floored[2] / 10];
}

function weightedAverageNullable(
  items: { value: number | null | undefined; weight: number }[]
): number | null {
  let weightedSum = 0;
  let validWeightSum = 0;

  for (const item of items) {
    if (!isNonNegativeFinite(item.value) || item.weight <= 0) {
      continue;
    }
    weightedSum += item.value * item.weight;
    validWeightSum += item.weight;
  }

  if (validWeightSum <= 0) {
    return null;
  }

  return round(weightedSum / validWeightSum, 2);
}

function computeSpread(values: number[]): ConsensusSpreadMetric {
  const min = round(Math.min(...values), 1);
  const max = round(Math.max(...values), 1);
  return {
    min,
    max,
    spread: round(max - min, 1),
  };
}

export function buildWeightedConsensusSimulation(
  simulations: ConsensusSimulationSet,
  performance: HistoricalModelPerformance | null = null
): WeightedConsensusSimulation {
  const { strategy, weights, validatedMatches, minSampleForWeighting } =
    resolveWeights(performance);

  const weightedModels = MODEL_ENTRIES.map(({ key, version }) => ({
    version,
    simulation: simulations[key],
    weight: weights[version],
  }));

  // 1X2 ponderado con suma exacta 100.0 %
  const rawHomeWin = weightedModels.reduce(
    (acc, m) => acc + m.simulation.outcomes.homeWin.probabilityPct * m.weight,
    0
  );
  const rawDraw = weightedModels.reduce(
    (acc, m) => acc + m.simulation.outcomes.draw.probabilityPct * m.weight,
    0
  );
  const rawAwayWin = weightedModels.reduce(
    (acc, m) => acc + m.simulation.outcomes.awayWin.probabilityPct * m.weight,
    0
  );

  const [homeWinPct, drawPct, awayWinPct] = roundPercentagesTo100([
    rawHomeWin,
    rawDraw,
    rawAwayWin,
  ]);

  // Dispersión 1X2 entre modelos
  const spread1x2 = {
    homeWin: computeSpread(
      weightedModels.map((m) => m.simulation.outcomes.homeWin.probabilityPct)
    ),
    draw: computeSpread(
      weightedModels.map((m) => m.simulation.outcomes.draw.probabilityPct)
    ),
    awayWin: computeSpread(
      weightedModels.map((m) => m.simulation.outcomes.awayWin.probabilityPct)
    ),
  };

  // Goles esperados ponderados
  const expectedGoalsHome = round(
    weightedModels.reduce(
      (acc, m) => acc + m.simulation.expectedGoals.home * m.weight,
      0
    ),
    2
  );
  const expectedGoalsAway = round(
    weightedModels.reduce(
      (acc, m) => acc + m.simulation.expectedGoals.away * m.weight,
      0
    ),
    2
  );
  const expectedGoalsTotal = round(
    weightedModels.reduce(
      (acc, m) => acc + m.simulation.expectedGoals.total * m.weight,
      0
    ),
    2
  );

  // Córners esperados ponderados (renormalizando sobre modelos con dato válido; null si ninguno)
  const expectedCorners = {
    home: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedCorners?.home,
        weight: m.weight,
      }))
    ),
    away: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedCorners?.away,
        weight: m.weight,
      }))
    ),
    total: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedCorners?.total,
        weight: m.weight,
      }))
    ),
  };

  // Tarjetas amarillas esperadas ponderadas (renormalizando sobre modelos con dato válido; null si ninguno)
  const expectedYellowCards = {
    home: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedYellowCards?.home,
        weight: m.weight,
      }))
    ),
    away: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedYellowCards?.away,
        weight: m.weight,
      }))
    ),
    total: weightedAverageNullable(
      weightedModels.map((m) => ({
        value: m.simulation.expectedYellowCards?.total,
        weight: m.weight,
      }))
    ),
  };

  // Marcadores exactos combinados por peso
  const scoreMap = new Map<string, number>();
  for (const m of weightedModels) {
    const scorelines = m.simulation.mostCommonScorelines ?? [];
    for (const row of scorelines) {
      if (!row || typeof row.score !== "string" || !isNonNegativeFinite(row.probabilityPct)) {
        continue;
      }
      scoreMap.set(
        row.score,
        (scoreMap.get(row.score) ?? 0) + row.probabilityPct * m.weight
      );
    }
  }

  const mostCommonScorelines = [...scoreMap.entries()]
    .map(([score, pct]) => ({
      score,
      probabilityPct: round(pct, 1),
    }))
    .filter((row) => row.probabilityPct > 0)
    .sort((a, b) => b.probabilityPct - a.probabilityPct || a.score.localeCompare(b.score))
    .slice(0, 8);

  return {
    version: CONSENSUS_MODEL_VERSION,
    match: simulations.v12.match,
    weightingStrategy: strategy,
    validatedMatches,
    minSampleForWeighting,
    weights,
    outcomes: {
      homeWin: { probabilityPct: homeWinPct },
      draw: { probabilityPct: drawPct },
      awayWin: { probabilityPct: awayWinPct },
    },
    spread1x2,
    expectedGoals: {
      home: expectedGoalsHome,
      away: expectedGoalsAway,
      total: expectedGoalsTotal,
    },
    expectedCorners,
    expectedYellowCards,
    mostCommonScorelines,
  };
}
