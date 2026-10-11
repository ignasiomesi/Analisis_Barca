import { MODEL_VERSIONS } from "./analysis-snapshot-helpers.mjs";
import { evaluateFrozenSnapshot } from "./postmatch-evaluation.mjs";

const finished = new Set(["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"]);
const number = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
const probability = value => number(value) && value <= 100;

export function hasStoredPostmatchValidation(record) {
  // Even a partially saved validation is protected; repairs require a separate operation.
  return [record.resultado_real, record.validacion, record.validado_at].some(value => value != null);
}

export function buildPostmatchValidation(record, match, evaluatedAt) {
  if (!Number.isFinite(Date.parse(evaluatedAt))) throw new Error("Invalid evaluation date");
  const evaluation = evaluateFrozenSnapshot(record, match);
  if (!Number.isFinite(Date.parse(record.snapshot_at)) || Date.parse(record.snapshot_at) >= Date.parse(match.fecha)) {
    throw new Error("Incomplete or invalid frozen snapshot: captured after kickoff");
  }
  if (Date.parse(evaluatedAt) < Date.parse(match.fecha)) throw new Error("Evaluation date precedes kickoff");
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
  const [matchResult, historyResult] = await Promise.all([
    db.from("partidos").select("id,fecha,estado,equipo_local_id,equipo_visitante_id,goles_local,goles_visitante").eq("id", matchId).maybeSingle(),
    db.from("analisis_historial").select("id,partido_id,motor_version,snapshot_at,prematch,resultado_real,validacion,validado_at")
      .eq("partido_id", matchId).order("snapshot_at", { ascending: false }).order("id", { ascending: false }),
  ]);
  for (const result of [matchResult, historyResult]) {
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
  const payload = buildPostmatchValidation(record, match, evaluatedAt);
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
