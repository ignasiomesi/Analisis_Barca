import { evaluateFrozenSnapshot } from "./postmatch-evaluation.mjs";

/** SELECT-only reader. Evaluate each saved snapshot separately, never merge or regenerate. */
export async function readPostmatchPreview(db, matchId) {
  if (!Number.isSafeInteger(matchId) || matchId < 1) throw new Error("Invalid match ID");
  const results = await Promise.all([
    db.from("partidos").select("id,fecha,estado,equipo_local_id,equipo_visitante_id,goles_local,goles_visitante,equipo_local:equipos!partidos_equipo_local_id_fkey(id,nombre),equipo_visitante:equipos!partidos_equipo_visitante_id_fkey(id,nombre)").eq("id", matchId).maybeSingle(),
    db.from("analisis_historial").select("id,partido_id,motor_version,snapshot_at,prematch,resultado_real,validacion,validado_at").eq("partido_id", matchId).order("snapshot_at", { ascending: false }),
    db.from("analisis_partidos").select("contexto_id,rol,posicion,partido_id").eq("partido_id", matchId),
    db.from("estadisticas_partido").select("*").eq("partido_id", matchId),
  ]);
  for (const result of results) if (result.error) throw new Error(`Supabase read: ${result.error.message}`);
  const [match, history, membership, statistics] = results.map(result => result.data);
  if (!match) throw new Error(`Match ${matchId} not found`);
  if (!history?.length) throw new Error(`No frozen snapshots for match ${matchId}`);
  return {
    preview: true,
    match,
    analysisMembership: membership ?? [],
    statistics: statistics ?? [],
    snapshots: history.map(record => ({
      motorVersion: record.motor_version,
      storedValidation: {
        resultado_real: record.resultado_real,
        validacion: record.validacion,
        validado_at: record.validado_at,
      },
      evaluation: evaluateFrozenSnapshot(record, match, statistics?.[0] ?? null),
    })),
  };
}
