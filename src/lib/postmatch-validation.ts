import type { PostmatchHistoryRecord, PostmatchValidation } from "@/types/postmatch-validation";

export const POSTMATCH_MODELS = ["simulation-v1.2", "dixon-coles-v1", "recency-poisson-v1", "historical-bootstrap-v1"] as const;

export function selectSavedPostmatchValidation(matchId: number, status: string | undefined, records: PostmatchHistoryRecord[]): PostmatchValidation | null {
  if (!["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"].includes(String(status).toUpperCase())) return null;
  for (const record of records) {
    if (record.partido_id !== matchId || !record.prematch || !record.resultado_real || !record.validado_at || !record.validacion) continue;
    const prematch = record.prematch as {
      nextMatch?: { id?: number; date?: string };
      simulations?: Record<string, { generatedAt?: string }>;
    };
    const validation = record.validacion as Partial<PostmatchValidation>;
    const kickoff = Date.parse(prematch.nextMatch?.date ?? "");
    if (validation.version !== "postmatch-validation-v1" || validation.status !== "validated" ||
        validation.matchId !== matchId || validation.historyId !== record.id ||
        !validation.actual || !Number.isInteger(validation.actual.homeGoals) || !Number.isInteger(validation.actual.awayGoals) ||
        validation.actual.homeGoals < 0 || validation.actual.awayGoals < 0 ||
        !Number.isFinite(Date.parse(validation.evaluatedAt ?? "")) || !validation.models ||
        prematch.nextMatch?.id !== matchId || !Number.isFinite(kickoff) ||
        !Number.isFinite(Date.parse(record.snapshot_at)) || Date.parse(record.snapshot_at) >= kickoff) continue;
    if (POSTMATCH_MODELS.every(version => {
      const model = validation.models?.[version];
      const saved = prematch.simulations?.[version];
      const capturedAt = Date.parse(saved?.generatedAt ?? record.snapshot_at);
      return saved && Number.isFinite(capturedAt) && capturedAt < kickoff && model?.status === "evaluated" &&
        model.outcome && (model.outcome.predicted == null || Array.isArray(model.outcome.predicted)) &&
        model.exactScore && Array.isArray(model.exactScore.mostLikely) &&
        model.expectedGoalsVsObserved;
    })) return validation as PostmatchValidation;
  }
  return null;
}
