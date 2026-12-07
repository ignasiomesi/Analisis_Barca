import type { POSTMATCH_MODELS } from "@/lib/postmatch-validation";

export type PostmatchModelVersion = (typeof POSTMATCH_MODELS)[number];

export type MetricSummary = {
  /** Promedio sobre observaciones válidas; null si n === 0. */
  value: number | null;
  /** Cantidad de partidos con dato válido para esta métrica. */
  n: number;
};

export type HitRateSummary = MetricSummary & {
  /** Cantidad de aciertos (hit === true). */
  hits: number;
};

export type ModelPerformanceSummary = {
  version: PostmatchModelVersion;
  /** Partidos validados pre-kickoff incluidos para este modelo. */
  validatedMatches: number;
  /** Tasa de acierto 1X2 en [0, 1] (null si n === 0). */
  hitRate1x2: HitRateSummary;
  /** Brier Score multicategoría en [0, 2], menor es mejor (null si n === 0). */
  brierScore: MetricSummary;
  /** MAE de goles totales (null si n === 0). */
  maeGoalsTotal: MetricSummary;
  /** MAE de córners totales (null si n === 0). */
  maeCornersTotal: MetricSummary;
  /** MAE de tarjetas amarillas totales (null si n === 0). */
  maeYellowCardsTotal: MetricSummary;
  /** Peso normalizado en [0, 1] para ensamble dinámico (suma 1 entre los 4 modelos). */
  suggestedWeight: number;
};

export type EnsembleWeightingStrategy = "inverse_brier" | "uniform_fallback";

export type HistoricalModelPerformance = {
  /** Cantidad total de partidos únicos con validación pre-kickoff válida. */
  totalValidatedMatches: number;
  /** Mínimo de partidos con Brier Score requerido por modelo para ponderar (3). */
  minSampleForWeighting: number;
  /** Estrategia efectivamente aplicada a suggestedWeight. */
  weightingStrategy: EnsembleWeightingStrategy;
  /** Timestamp más reciente de validación incluida (null si no hay partidos). */
  latestValidatedAt: string | null;
  /** Resumen por cada uno de los 4 modelos activos. */
  models: Record<PostmatchModelVersion, ModelPerformanceSummary>;
};
