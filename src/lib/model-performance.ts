import {
  POSTMATCH_MODELS,
  selectSavedPostmatchValidation,
} from "@/lib/postmatch-validation";
import type { PostmatchHistoryRecord } from "@/types/postmatch-validation";
import type {
  EnsembleWeightingStrategy,
  HistoricalModelPerformance,
  MetricSummary,
  ModelPerformanceSummary,
  PostmatchModelVersion,
} from "@/types/model-performance";

export const MIN_SAMPLE_FOR_WEIGHTING = 3;

const BRIER_EPSILON = 1e-6;
const PROBABILITY_SUM_TOLERANCE = 0.031;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isNonNegativeFinite = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0;

const isProbabilityPct = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0 && value <= 100;

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

type PrematchSimulationOutcomes = {
  homeWin?: { probabilityPct?: unknown };
  draw?: { probabilityPct?: unknown };
  awayWin?: { probabilityPct?: unknown };
};

type PrematchShape = {
  simulations?: Record<
    string,
    {
      outcomes?: PrematchSimulationOutcomes;
    }
  >;
};

export function computeMulticlassBrierScore(
  probabilitiesPct: { homeWin: number; draw: number; awayWin: number },
  actualOutcome: "1" | "X" | "2"
): number | null {
  if (actualOutcome !== "1" && actualOutcome !== "X" && actualOutcome !== "2") {
    return null;
  }

  const { homeWin, draw, awayWin } = probabilitiesPct;
  if (
    !isProbabilityPct(homeWin) ||
    !isProbabilityPct(draw) ||
    !isProbabilityPct(awayWin)
  ) {
    return null;
  }

  const totalPct = homeWin + draw + awayWin;
  if (Math.abs(totalPct - 100) > PROBABILITY_SUM_TOLERANCE) {
    return null;
  }

  const p1 = homeWin / 100;
  const px = draw / 100;
  const p2 = awayWin / 100;

  const y1 = actualOutcome === "1" ? 1 : 0;
  const yx = actualOutcome === "X" ? 1 : 0;
  const y2 = actualOutcome === "2" ? 1 : 0;

  return round6((p1 - y1) ** 2 + (px - yx) ** 2 + (p2 - y2) ** 2);
}

export function computeEnsembleWeights(
  brierByModel: Record<PostmatchModelVersion, MetricSummary>,
  minSample = MIN_SAMPLE_FOR_WEIGHTING
): {
  strategy: EnsembleWeightingStrategy;
  weights: Record<PostmatchModelVersion, number>;
} {
  const effectiveMinSample =
    Number.isInteger(minSample) && minSample >= 1
      ? minSample
      : MIN_SAMPLE_FOR_WEIGHTING;

  const uniformWeight = round6(1 / POSTMATCH_MODELS.length);
  const allEligible = POSTMATCH_MODELS.every((version) => {
    const metric = brierByModel[version];
    return (
      metric.n >= effectiveMinSample &&
      metric.value !== null &&
      isNonNegativeFinite(metric.value)
    );
  });

  if (!allEligible) {
    const weights = {} as Record<PostmatchModelVersion, number>;
    for (const version of POSTMATCH_MODELS) {
      weights[version] = uniformWeight;
    }
    return {
      strategy: "uniform_fallback",
      weights,
    };
  }

  const rawWeights = {} as Record<PostmatchModelVersion, number>;
  let rawSum = 0;

  for (const version of POSTMATCH_MODELS) {
    const brier = brierByModel[version].value as number;
    const raw = 1 / Math.max(brier, BRIER_EPSILON);
    rawWeights[version] = raw;
    rawSum += raw;
  }

  const weights = {} as Record<PostmatchModelVersion, number>;
  let allocated = 0;

  for (let index = 0; index < POSTMATCH_MODELS.length; index++) {
    const version = POSTMATCH_MODELS[index];
    if (index === POSTMATCH_MODELS.length - 1) {
      weights[version] = round6(Math.max(0, 1 - allocated));
    } else {
      const normalized = round6(rawWeights[version] / rawSum);
      weights[version] = normalized;
      allocated += normalized;
    }
  }

  return {
    strategy: "inverse_brier",
    weights,
  };
}

type Accumulator = {
  validatedMatches: number;
  hits: number;
  hitN: number;
  brierSum: number;
  brierN: number;
  goalsMaeSum: number;
  goalsMaeN: number;
  cornersMaeSum: number;
  cornersMaeN: number;
  yellowCardsMaeSum: number;
  yellowCardsMaeN: number;
};

function createAccumulator(): Accumulator {
  return {
    validatedMatches: 0,
    hits: 0,
    hitN: 0,
    brierSum: 0,
    brierN: 0,
    goalsMaeSum: 0,
    goalsMaeN: 0,
    cornersMaeSum: 0,
    cornersMaeN: 0,
    yellowCardsMaeSum: 0,
    yellowCardsMaeN: 0,
  };
}

function compareRecency(a: PostmatchHistoryRecord, b: PostmatchHistoryRecord) {
  const timeA = Date.parse(a.validado_at ?? "");
  const timeB = Date.parse(b.validado_at ?? "");
  const validA = Number.isFinite(timeA);
  const validB = Number.isFinite(timeB);

  if (validA && validB && timeA !== timeB) {
    return timeB - timeA;
  }
  if (validA !== validB) {
    return validA ? -1 : 1;
  }

  const snapA = Date.parse(a.snapshot_at ?? "");
  const snapB = Date.parse(b.snapshot_at ?? "");
  if (Number.isFinite(snapA) && Number.isFinite(snapB) && snapA !== snapB) {
    return snapB - snapA;
  }

  return (b.id ?? 0) - (a.id ?? 0);
}

function averageOrNull(sum: number, n: number): number | null {
  return n > 0 ? round6(sum / n) : null;
}

export function aggregateModelPerformance(
  records: PostmatchHistoryRecord[],
  options?: { minSampleForWeighting?: number }
): HistoricalModelPerformance {
  const minSampleForWeighting =
    options?.minSampleForWeighting ?? MIN_SAMPLE_FOR_WEIGHTING;

  const byMatch = new Map<number, PostmatchHistoryRecord[]>();
  for (const record of records) {
    if (
      !record ||
      !Number.isSafeInteger(record.partido_id) ||
      record.partido_id < 1
    ) {
      continue;
    }
    const group = byMatch.get(record.partido_id);
    if (group) {
      group.push(record);
    } else {
      byMatch.set(record.partido_id, [record]);
    }
  }

  const accumulators = {} as Record<PostmatchModelVersion, Accumulator>;
  for (const version of POSTMATCH_MODELS) {
    accumulators[version] = createAccumulator();
  }

  let totalValidatedMatches = 0;
  let latestValidatedTimestamp = -Infinity;
  let latestValidatedAt: string | null = null;

  for (const [matchId, group] of byMatch) {
    const ordered = [...group].sort(compareRecency);
    let selectedRecord: PostmatchHistoryRecord | null = null;
    let selectedValidation = null;

    for (const candidate of ordered) {
      const validation = selectSavedPostmatchValidation(matchId, "FINISHED", [
        candidate,
      ]);
      if (validation) {
        selectedRecord = candidate;
        selectedValidation = validation;
        break;
      }
    }

    if (!selectedRecord || !selectedValidation) {
      continue;
    }

    totalValidatedMatches += 1;

    const validatedStamp =
      selectedRecord.validado_at ?? selectedValidation.evaluatedAt;
    const parsedValidatedStamp = Date.parse(validatedStamp);
    if (
      Number.isFinite(parsedValidatedStamp) &&
      parsedValidatedStamp > latestValidatedTimestamp
    ) {
      latestValidatedTimestamp = parsedValidatedStamp;
      latestValidatedAt = validatedStamp;
    }

    const prematch = selectedRecord.prematch as PrematchShape | null;
    const actualOutcome = selectedValidation.actual.outcome;

    for (const version of POSTMATCH_MODELS) {
      const acc = accumulators[version];
      const modelValidation = selectedValidation.models[version];
      if (!modelValidation) {
        continue;
      }

      acc.validatedMatches += 1;

      if (typeof modelValidation.outcome.hit === "boolean") {
        acc.hitN += 1;
        if (modelValidation.outcome.hit) {
          acc.hits += 1;
        }
      }

      const outcomes = prematch?.simulations?.[version]?.outcomes;
      if (
        (actualOutcome === "1" ||
          actualOutcome === "X" ||
          actualOutcome === "2") &&
        isProbabilityPct(outcomes?.homeWin?.probabilityPct) &&
        isProbabilityPct(outcomes?.draw?.probabilityPct) &&
        isProbabilityPct(outcomes?.awayWin?.probabilityPct)
      ) {
        const brier = computeMulticlassBrierScore(
          {
            homeWin: outcomes.homeWin.probabilityPct,
            draw: outcomes.draw.probabilityPct,
            awayWin: outcomes.awayWin.probabilityPct,
          },
          actualOutcome
        );
        if (brier !== null) {
          acc.brierSum += brier;
          acc.brierN += 1;
        }
      }

      const goalsError =
        modelValidation.expectedGoalsVsObserved?.total?.absoluteError;
      if (isNonNegativeFinite(goalsError)) {
        acc.goalsMaeSum += goalsError;
        acc.goalsMaeN += 1;
      }

      const cornersError =
        modelValidation.expectedCornersVsObserved?.total?.absoluteError;
      if (isNonNegativeFinite(cornersError)) {
        acc.cornersMaeSum += cornersError;
        acc.cornersMaeN += 1;
      }

      const yellowCardsError =
        modelValidation.expectedYellowCardsVsObserved?.total?.absoluteError;
      if (isNonNegativeFinite(yellowCardsError)) {
        acc.yellowCardsMaeSum += yellowCardsError;
        acc.yellowCardsMaeN += 1;
      }
    }
  }

  const brierByModel = {} as Record<PostmatchModelVersion, MetricSummary>;
  for (const version of POSTMATCH_MODELS) {
    const acc = accumulators[version];
    brierByModel[version] = {
      value: averageOrNull(acc.brierSum, acc.brierN),
      n: acc.brierN,
    };
  }

  const { strategy, weights } = computeEnsembleWeights(
    brierByModel,
    minSampleForWeighting
  );

  const models = {} as Record<PostmatchModelVersion, ModelPerformanceSummary>;
  for (const version of POSTMATCH_MODELS) {
    const acc = accumulators[version];
    models[version] = {
      version,
      validatedMatches: acc.validatedMatches,
      hitRate1x2: {
        hits: acc.hits,
        n: acc.hitN,
        value: averageOrNull(acc.hits, acc.hitN),
      },
      brierScore: brierByModel[version],
      maeGoalsTotal: {
        value: averageOrNull(acc.goalsMaeSum, acc.goalsMaeN),
        n: acc.goalsMaeN,
      },
      maeCornersTotal: {
        value: averageOrNull(acc.cornersMaeSum, acc.cornersMaeN),
        n: acc.cornersMaeN,
      },
      maeYellowCardsTotal: {
        value: averageOrNull(acc.yellowCardsMaeSum, acc.yellowCardsMaeN),
        n: acc.yellowCardsMaeN,
      },
      suggestedWeight: weights[version],
    };
  }

  return {
    totalValidatedMatches,
    minSampleForWeighting,
    weightingStrategy: strategy,
    latestValidatedAt,
    models,
  };
}
