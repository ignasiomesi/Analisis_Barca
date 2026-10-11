import "server-only";
import { supabase } from "@/lib/supabase";
import { selectSavedPostmatchValidation } from "@/lib/postmatch-validation";
import type { PostmatchHistoryRecord } from "@/types/postmatch-validation";

export async function getSavedPostmatchValidation(matchId: string, status: string | undefined) {
  const id = /^(?:supabase-)?(\d+)$/.exec(matchId)?.[1];
  if (!supabase || !id || !["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"].includes(String(status).toUpperCase())) return null;
  const { data, error } = await supabase.from("analisis_historial")
    .select("id,partido_id,snapshot_at,prematch,resultado_real,validacion,validado_at")
    .eq("partido_id", Number(id)).order("validado_at", { ascending: false, nullsFirst: false });
  if (error) throw new Error(`Lectura de validación postpartido: ${error.message}`);
  return selectSavedPostmatchValidation(Number(id), status, (data ?? []) as PostmatchHistoryRecord[]);
}
