import { buildPostmatchValidation, hasStoredPostmatchValidation, IncompletePostmatchSnapshotError, savePostmatchValidation } from "./postmatch-persistence.mjs";

const PAGE_SIZE = 100;
const FINISHED = new Set(["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"]);

async function readHistory(db) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db.from("analisis_historial")
      .select("id,partido_id,motor_version,snapshot_at,prematch,resultado_real,validacion,validado_at")
      .order("snapshot_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(`Supabase read: ${error.message}`);
    if (!Array.isArray(data)) throw new Error("Invalid Supabase history response");
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

/** Enumerate all historical snapshots. Missing inputs are normal; invalid data is fatal. */
export async function saveAllPostmatchValidations({ db, write = false, evaluatedAt = new Date().toISOString() }) {
  if (!Number.isFinite(Date.parse(evaluatedAt))) throw new Error("Invalid evaluation date");
  const groups = new Map();
  for (const record of await readHistory(db)) {
    if (!record || !Number.isSafeInteger(record.id) || record.id < 1 ||
        !Number.isSafeInteger(record.partido_id) || record.partido_id < 1) throw new Error("Invalid history/match ID");
    if (!groups.has(record.partido_id)) groups.set(record.partido_id, []);
    groups.get(record.partido_id).push(record);
  }
  const ids = [...groups.keys()];
  const matches = new Map();
  for (let offset = 0; offset < ids.length; offset += PAGE_SIZE) {
    const { data, error } = await db.from("partidos")
      .select("id,fecha,estado,equipo_local_id,equipo_visitante_id,goles_local,goles_visitante")
      .in("id", ids.slice(offset, offset + PAGE_SIZE));
    if (error) throw new Error(`Supabase read: ${error.message}`);
    if (!Array.isArray(data)) throw new Error("Invalid Supabase matches response");
    for (const match of data) {
      if (!match || !Number.isSafeInteger(match.id) || !groups.has(match.id) || matches.has(match.id)) {
        throw new Error("Invalid or duplicate match data");
      }
      matches.set(match.id, match);
    }
  }
  const statistics = new Map();
  for (let offset = 0; offset < ids.length; offset += PAGE_SIZE) {
    const { data, error } = await db.from("estadisticas_partido")
      .select("partido_id,corners_local,corners_visitante,amarillas_local,amarillas_visitante")
      .in("partido_id", ids.slice(offset, offset + PAGE_SIZE));
    if (error) throw new Error(`Supabase read: ${error.message}`);
    if (!Array.isArray(data)) throw new Error("Invalid Supabase statistics response");
    for (const row of data) {
      if (!row || !Number.isSafeInteger(row.partido_id) || !groups.has(row.partido_id)) {
        throw new Error("Invalid statistics data");
      }
      statistics.set(row.partido_id, row);
    }
  }

  // Preflight every candidate before any writes, so invalid later records cannot be hidden.
  const results = [];
  for (const [matchId, records] of groups) {
    const match = matches.get(matchId);
    if (!match) throw new Error(`Missing match ${matchId} referenced by history`);
    const existing = records.find(hasStoredPostmatchValidation);
    if (existing) {
      results.push({ matchId, historyId: existing.id, action: "unchanged", written: false, reason: "Existing validation is protected" });
      continue;
    }
    if (typeof match.estado !== "string" || !match.estado.trim()) throw new Error(`Invalid status for match ${matchId}`);
    if (!FINISHED.has(match.estado.toUpperCase())) {
      results.push({ matchId, action: "skipped", written: false, code: "not_finished", reason: "Match has not finished" });
      continue;
    }
    for (const side of ["goles_local", "goles_visitante"]) {
      if (match[side] != null && (!Number.isInteger(match[side]) || match[side] < 0)) throw new Error(`Invalid goals for match ${matchId}`);
    }
    if (match.goles_local == null || match.goles_visitante == null) {
      results.push({ matchId, action: "skipped", written: false, code: "missing_result", reason: "Actual goal counts not yet available" });
      continue;
    }
    const record = records[0]; // same ordering as the single-match persistence helper
    try {
      const payload = buildPostmatchValidation(record, match, evaluatedAt, statistics.get(matchId) ?? null);
      results.push({ matchId, historyId: record.id, action: "preview", written: false, payload });
    } catch (error) {
      if (!(error instanceof IncompletePostmatchSnapshotError)) throw error;
      results.push({ matchId, historyId: record.id, action: "skipped", written: false, code: error.code, reason: error.message });
    }
  }
  if (write) {
    for (let index = 0; index < results.length; index++) {
      const result = results[index];
      if (result.action !== "preview") continue;
      try {
        // Reread eligibility; reuse the atomic null-filter update and concurrency protection.
        results[index] = { matchId: result.matchId, ...await savePostmatchValidation({ db, matchId: result.matchId, write: true, evaluatedAt }) };
      } catch (error) {
        if (!(error instanceof IncompletePostmatchSnapshotError)) throw error;
        results[index] = { matchId: result.matchId, action: "skipped", written: false, code: error.code, reason: error.message };
      }
    }
  }
  return {
    mode: write ? "write" : "preview",
    results,
    summary: {
      considered: results.length,
      eligible: results.filter(row => row.action === "preview" || row.action === "saved").length,
      written: results.filter(row => row.written).length,
      unchanged: results.filter(row => row.action === "unchanged").length,
      skipped: results.filter(row => row.action === "skipped").length,
      incomplete: results.filter(row => row.code === "incomplete_snapshots").length,
    },
  };
}
