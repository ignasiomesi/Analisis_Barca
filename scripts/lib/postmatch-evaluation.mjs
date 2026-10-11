import { MODEL_VERSIONS } from "./analysis-snapshot-helpers.mjs";

const FINISHED = new Set(["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"]);
const OUTCOMES = { homeWin: "1", draw: "X", awayWin: "2" };
const finite = value => typeof value === "number" && Number.isFinite(value);
const pct = value => finite(value) && value >= 0 && value <= 100;
const rounded = value => Math.round(value * 1e6) / 1e6;

function modalHit(candidates, actual) {
  if (!candidates?.length) return null;
  if (!candidates.includes(actual)) return false;
  return candidates.length === 1 ? true : null;
}

function comparison(predicted, actual) {
  return finite(predicted) && predicted >= 0
    ? { predicted, actual, error: rounded(predicted - actual), absoluteError: rounded(Math.abs(predicted - actual)) }
    : null;
}

function parseScore(score) {
  const match = typeof score === "string" && /^(\d+)-(\d+)$/.exec(score);
  return match ? { home: Number(match[1]), away: Number(match[2]) } : null;
}

function evaluateModel(prediction, version, record, match, actual) {
  if (prediction == null) return { status: "missing", reason: "No saved prediction for this version" };
  if (typeof prediction !== "object" || Array.isArray(prediction) ||
      (prediction.version != null && prediction.version !== version)) {
    return { status: "invalid", reason: "Invalid prediction/version" };
  }
  const identity = prediction.match;
  if (identity && (String(identity.id) !== String(match.id) ||
      (identity.home?.id != null && String(identity.home.id) !== String(match.equipo_local_id)) ||
      (identity.away?.id != null && String(identity.away.id) !== String(match.equipo_visitante_id)))) {
    return { status: "invalid", reason: "Prediction belongs to another match or team orientation" };
  }
  const capturedAt = prediction.generatedAt ?? record.snapshot_at;
  if (!Number.isFinite(Date.parse(capturedAt)) || !Number.isFinite(Date.parse(match.fecha)) ||
      Date.parse(capturedAt) >= Date.parse(match.fecha)) {
    return { status: "invalid", reason: "Cannot verify a frozen prediction before kickoff" };
  }

  const probabilities = Object.fromEntries(Object.entries(OUTCOMES)
    .filter(([key]) => pct(prediction.outcomes?.[key]?.probabilityPct))
    .map(([key, label]) => [label, prediction.outcomes[key].probabilityPct]));
  const completeOutcomes = Object.keys(probabilities).length === 3;
  const highestOutcome = completeOutcomes ? Math.max(...Object.values(probabilities)) : null;
  const predictedOutcomes = completeOutcomes
    ? Object.keys(probabilities).filter(key => probabilities[key] === highestOutcome) : null;

  // The stored scoreline list is partial. An absent real score is unknown, never zero.
  const scorelines = Array.isArray(prediction.mostCommonScorelines)
    ? prediction.mostCommonScorelines.filter(item => parseScore(item?.score) && pct(item?.probabilityPct)) : [];
  const highestScore = scorelines.length ? Math.max(...scorelines.map(item => item.probabilityPct)) : null;
  const mostLikelyScores = scorelines.filter(item => item.probabilityPct === highestScore);
  const exactProbability = scorelines.find(item => item.score === actual.score)?.probabilityPct ?? null;
  const singleScore = mostLikelyScores.length === 1 ? parseScore(mostLikelyScores[0].score) : null;

  return {
    status: "evaluated",
    generatedAt: capturedAt,
    outcome: {
      actual: actual.outcome,
      predicted: predictedOutcomes,
      hit: modalHit(predictedOutcomes, actual.outcome),
      realOutcomeProbabilityPct: probabilities[actual.outcome] ?? null,
    },
    exactScore: {
      actual: actual.score,
      mostLikely: mostLikelyScores.map(item => ({ score: item.score, probabilityPct: item.probabilityPct })),
      hit: modalHit(mostLikelyScores.map(item => item.score), actual.score),
      realScoreProbabilityPct: exactProbability,
      probabilityUnavailableReason: exactProbability == null ? "Real score absent from saved scoreline probabilities" : null,
    },
    goalsFromMostLikelyScore: {
      home: singleScore ? comparison(singleScore.home, actual.homeGoals) : null,
      away: singleScore ? comparison(singleScore.away, actual.awayGoals) : null,
    },
    // Model expected goals are compared to observed goals, not to nonexistent actual xG.
    expectedGoalsVsObserved: {
      home: comparison(prediction.expectedGoals?.home, actual.homeGoals),
      away: comparison(prediction.expectedGoals?.away, actual.awayGoals),
      total: comparison(prediction.expectedGoals?.total, actual.homeGoals + actual.awayGoals),
    },
  };
}

/** Pure evaluation: no simulation runners, clock, mutation, network or persistence. */
export function evaluateFrozenSnapshot(record, match) {
  if (String(record?.partido_id) !== String(match?.id) || match?.id == null) {
    throw new Error("Snapshot and actual match IDs do not match");
  }
  if (record.prematch?.nextMatch?.id != null && String(record.prematch.nextMatch.id) !== String(match.id)) {
    throw new Error("Prematch belongs to another match");
  }
  if (!FINISHED.has(String(match.estado).toUpperCase()) ||
      !Number.isInteger(match.goles_local) || match.goles_local < 0 ||
      !Number.isInteger(match.goles_visitante) || match.goles_visitante < 0) {
    throw new Error("A completed match with both actual goal counts is required");
  }
  const actual = {
    homeGoals: match.goles_local,
    awayGoals: match.goles_visitante,
    score: `${match.goles_local}-${match.goles_visitante}`,
    outcome: match.goles_local > match.goles_visitante ? "1" : match.goles_local === match.goles_visitante ? "X" : "2",
  };
  return {
    matchId: match.id,
    historyId: record.id ?? null,
    snapshotAt: record.snapshot_at ?? null,
    actual,
    models: Object.fromEntries(MODEL_VERSIONS.map(version => [version,
      evaluateModel(record.prematch?.simulations?.[version], version, record, match, actual),
    ])),
  };
}
