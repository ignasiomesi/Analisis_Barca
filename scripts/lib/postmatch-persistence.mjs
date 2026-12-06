import { MODEL_VERSIONS } from "./analysis-snapshot-helpers.mjs";
import { evaluateFrozenSnapshot } from "./postmatch-evaluation.mjs";

const finished = new Set(["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"]);
const number = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
const probability = value => number(value) && value <= 100;

export class IncompletePostmatchSnapshotError extends Error {
  constructor(fields) {
    super(`Incomplete or invalid frozen snapshot: missing ${fields.join(", ")}`);
    this.name = "IncompletePostmatchSnapshotError";
    this.code = "incomplete_snapshots";
  }
}

function assertSnapshotsAvailable(record) {
  const object = value => value != null && typeof value === "object" && !Array.isArray(value);
  const missing = [];
  if (record.prematch != null && !object(record.prematch)) throw new Error("Invalid prematch data");
  const simulations = record.prematch?.simulations;
  if (simulations != null && !object(simulations)) throw new Error("Invalid simulations data");
  for (const version of MODEL_VERSIONS) {
    const model = simulations?.[version];
    if (model == null) { missing.push(version); continue; }
    if (!object(model)) throw new Error(`Invalid frozen snapshot: ${version}`);
    if (model.version == null) missing.push(`${version}.version`);
    else if (model.version !== version) throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
    for (const field of ["outcomes", "expectedGoals"]) {
      if (model[field] != null && !object(model[field])) throw new Error(`Invalid ${version}.${field}`);
    }
    for (const outcome of ["homeWin", "draw", "awayWin"]) {
      const row = model.outcomes?.[outcome];
      if (row != null && !object(row)) throw new Error(`Invalid ${version}.outcomes.${outcome}`);
      const value = row?.probabilityPct;
      if (value == null) missing.push(`${version}.outcomes.${outcome}`);
      else if (!probability(value)) throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
    }
    const values = ["homeWin", "draw", "awayWin"].map(key => model.outcomes?.[key]?.probabilityPct);
    if (values.every(probability) && Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) > 0.031) {
      throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
    }
    for (const side of ["home", "away"]) {
      const value = model.expectedGoals?.[side];
      if (value == null) missing.push(`${version}.expectedGoals.${side}`);
      else if (!number(value)) throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
    }
    const scores = model.mostCommonScorelines;
    if (scores == null || (Array.isArray(scores) && !scores.length)) {
      missing.push(`${version}.mostCommonScorelines`);
    } else {
      if (!Array.isArray(scores)) throw new Error(`Invalid ${version}.mostCommonScorelines`);
      for (const row of scores) {
        if (!object(row)) throw new Error(`Invalid ${version}.mostCommonScorelines`);
        if (row.score == null || row.probabilityPct == null) missing.push(`${version}.mostCommonScorelines.fields`);
        else if (typeof row.score !== "string" || !/^\d+-\d+$/.test(row.score) || !probability(row.probabilityPct)) {
          throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
        }
      }
    }
  }
  if (missing.length) throw new IncompletePostmatchSnapshotError(missing);
}

export function hasStoredPostmatchValidation(record) {
  // Even a partially saved validation is protected; repairs require a separate operation.
  return [record.resultado_real, record.validacion, record.validado_at].some(value => value != null);
}

export function buildPostmatchValidation(record, match, evaluatedAt, statistics = null) {
  if (!Number.isFinite(Date.parse(evaluatedAt))) throw new Error("Invalid evaluation date");
  const evaluation = evaluateFrozenSnapshot(record, match, statistics);
  if (!Number.isFinite(Date.parse(record.snapshot_at)) || Date.parse(record.snapshot_at) >= Date.parse(match.fecha)) {
    throw new Error("Incomplete or invalid frozen snapshot: captured after kickoff");
  }
  if (Date.parse(evaluatedAt) < Date.parse(match.fecha)) throw new Error("Evaluation date precedes kickoff");
  for (const [version, model] of Object.entries(evaluation.models)) {
    if (model.status === "invalid") throw new Error(`Incomplete or invalid frozen snapshot: ${version}: ${model.reason}`);
  }
  assertSnapshotsAvailable(record);
  for (const version of MODEL_VERSIONS) {
    const saved = record.prematch?.simulations?.[version];
    const model = evaluation.models[version];
    const probabilities = ["homeWin", "draw", "awayWin"].map(key => saved?.outcomes?.[key]?.probabilityPct);
    const scores = saved?.mostCommonScorelines;
    if (model.status !== "evaluated" || saved?.version !== version ||
        !probabilities.every(probability) || Math.abs(probabilities.reduce((a, b) => a + b, 0) - 100) > 0.031 ||
        !number(saved?.expectedGoals?.home) || !number(saved?.expectedGoals?.away) ||
        !Array.isArray(scores) || !scores.length ||
        scores.some(row => !/^\d+-\d+$/.test(row?.score ?? "") || !probability(row?.probabilityPct))) {
      throw new Error(`Incomplete or invalid frozen snapshot: ${version}`);
    }
  }
  return {
    resultado_real: {
      ...evaluation.actual,
      matchId: match.id,
      homeTeamId: match.equipo_local_id,
      awayTeamId: match.equipo_visitante_id,
      status: match.estado,
      source: "partidos",
    },
    validacion: {
      ...evaluation,
      version: "postmatch-validation-v1",
      status: "validated",
      evaluatedAt,
      models: Object.fromEntries(Object.entries(evaluation.models).map(([version, model]) =>
        [version, { ...model, evaluatedAt }])),
    },
    validado_at: evaluatedAt,
  };
}

export async function savePostmatchValidation({ db, matchId, write = false, evaluatedAt = new Date().toISOString() }) {
  if (!Number.isSafeInteger(matchId) || matchId < 1) throw new Error("Invalid match ID");
  const [matchResult, historyResult, statisticsResult] = await Promise.all([
    db.from("partidos").select("id,fecha,estado,equipo_local_id,equipo_visitante_id,goles_local,goles_visitante").eq("id", matchId).maybeSingle(),
    db.from("analisis_historial").select("id,partido_id,motor_version,snapshot_at,prematch,resultado_real,validacion,validado_at")
      .eq("partido_id", matchId).order("snapshot_at", { ascending: false }).order("id", { ascending: false }),
    db.from("estadisticas_partido").select("corners_local,corners_visitante,amarillas_local,amarillas_visitante")
      .eq("partido_id", matchId).maybeSingle(),
  ]);
  for (const result of [matchResult, historyResult, statisticsResult]) {
    if (result.error) throw new Error(`Supabase read: ${result.error.message}`);
  }
  const match = matchResult.data;
  if (!match || !finished.has(String(match.estado).toUpperCase()) ||
      !Number.isInteger(match.goles_local) || match.goles_local < 0 ||
      !Number.isInteger(match.goles_visitante) || match.goles_visitante < 0) {
    throw new Error("A completed match with both actual goal counts is required");
  }
  const records = historyResult.data ?? [];
  if (!records.length) throw new Error(`No frozen snapshots for match ${matchId}`);
  const existing = records.find(hasStoredPostmatchValidation);
  if (existing) return { action: "unchanged", written: false, historyId: existing.id, reason: "Existing validation is protected" };

  // Use one deterministic history row, never combine models from different snapshots.
  const record = records[0];
  const payload = buildPostmatchValidation(record, match, evaluatedAt, statisticsResult.data);
  if (!write) return { action: "preview", written: false, historyId: record.id, payload };

  // Atomic compare-and-set: a competing writer cannot replace an existing validation.
  const { data, error } = await db.from("analisis_historial").update(payload)
    .eq("id", record.id).eq("partido_id", matchId)
    .is("resultado_real", null).is("validacion", null).is("validado_at", null)
    .select("id");
  if (error) throw new Error(`Supabase write: ${error.message}`);
  if (data?.length === 1) return { action: "saved", written: true, historyId: record.id, payload };
  // Distinguish a concurrent validation from a silently denied or deleted row.
  const reread = await db.from("analisis_historial").select("id,resultado_real,validacion,validado_at")
    .eq("id", record.id).maybeSingle();
  if (reread.error) throw new Error(`Supabase read: ${reread.error.message}`);
  if (reread.data && hasStoredPostmatchValidation(reread.data)) {
    return { action: "unchanged", written: false, historyId: record.id, reason: "Concurrent validation is protected" };
  }
  throw new Error("Validation was not saved; the history row is missing or the update was denied");
}
