export type GoalComparison = {
  predicted: number;
  actual: number;
  error: number;
  absoluteError: number;
};

export type PostmatchModelValidation = {
  status: "evaluated";
  generatedAt: string;
  evaluatedAt: string;
  outcome: {
    actual: string;
    predicted: string[] | null;
    hit: boolean | null;
    realOutcomeProbabilityPct: number | null;
  };
  exactScore: {
    actual: string;
    mostLikely: { score: string; probabilityPct: number }[];
    hit: boolean | null;
    realScoreProbabilityPct: number | null;
    probabilityUnavailableReason: string | null;
  };
  goalsFromMostLikelyScore: { home: GoalComparison | null; away: GoalComparison | null };
  expectedGoalsVsObserved: { home: GoalComparison | null; away: GoalComparison | null; total: GoalComparison | null };
  expectedCornersVsObserved?: { home: GoalComparison | null; away: GoalComparison | null; total: GoalComparison | null };
  expectedYellowCardsVsObserved?: { home: GoalComparison | null; away: GoalComparison | null; total: GoalComparison | null };
};

export type PostmatchValidation = {
  version: "postmatch-validation-v1";
  status: "validated";
  matchId: number;
  historyId: number;
  snapshotAt: string;
  evaluatedAt: string;
  actual: {
    homeGoals: number;
    awayGoals: number;
    score: string;
    outcome: string;
    corners?: { home: number | null; away: number | null };
    yellowCards?: { home: number | null; away: number | null };
  };
  models: Record<string, PostmatchModelValidation>;
};

export type PostmatchHistoryRecord = {
  id: number;
  partido_id: number;
  snapshot_at: string;
  prematch: unknown;
  resultado_real: unknown;
  validacion: unknown;
  validado_at: string | null;
};
