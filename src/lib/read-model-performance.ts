import "server-only";

import { requireSupabase } from "@/lib/supabase";
import { aggregateModelPerformance } from "@/lib/model-performance";
import type { PostmatchHistoryRecord } from "@/types/postmatch-validation";
import type { HistoricalModelPerformance } from "@/types/model-performance";

const PAGE_SIZE = 100;

export async function getHistoricalModelPerformance(): Promise<HistoricalModelPerformance | null> {
  try {
    const db = requireSupabase();
    const rows: PostmatchHistoryRecord[] = [];

    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await db
        .from("analisis_historial")
        .select(
          "id,partido_id,snapshot_at,prematch,resultado_real,validacion,validado_at"
        )
        .not("validacion", "is", null)
        .not("validado_at", "is", null)
        .order("validado_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error || !Array.isArray(data)) {
        return null;
      }

      rows.push(...(data as PostmatchHistoryRecord[]));

      if (data.length < PAGE_SIZE) {
        break;
      }
    }

    if (rows.length === 0) {
      return null;
    }

    return aggregateModelPerformance(rows);
  } catch {
    return null;
  }
}
