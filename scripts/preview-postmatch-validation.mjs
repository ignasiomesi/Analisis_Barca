import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./lib/goal-api.mjs";
import { readPostmatchPreview } from "./lib/postmatch-preview.mjs";

// Intentionally no write mode, simulator imports or connection to update-analysis.
try {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== "--json" && !/^--match-id=\d+$/.test(arg)) ||
      args.filter(arg => arg.startsWith("--match-id=")).length > 1) {
    throw new Error("Usage: node scripts/preview-postmatch-validation.mjs [--match-id=99] [--json]");
  }
  const matchId = Number(args.find(arg => arg.startsWith("--match-id="))?.split("=")[1] ?? 99);
  loadEnv();
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase configuration");
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(30000) }) },
  });
  const preview = await readPostmatchPreview(db, matchId);
  if (args.includes("--json")) {
    console.log(JSON.stringify(preview, null, 2));
  } else {
    const match = preview.match;
    console.log(`PREVIEW · ${match.id}: ${match.equipo_local?.nombre ?? match.equipo_local_id} vs ${match.equipo_visitante?.nombre ?? match.equipo_visitante_id} · ${match.goles_local}-${match.goles_visitante} (${match.estado})`);
    for (const { evaluation } of preview.snapshots) {
      console.log(`Snapshot ${evaluation.historyId} · ${evaluation.snapshotAt}`);
      console.table(Object.entries(evaluation.models).map(([version, model]) => ({
        model: version,
        status: model.status,
        prediction1X2: model.outcome?.predicted?.join(" / ") ?? "N/D",
        hit1X2: model.outcome?.hit ?? "N/D",
        realOutcomePct: model.outcome?.realOutcomeProbabilityPct ?? "N/D",
        mostLikelyScore: model.exactScore?.mostLikely.map(item => item.score).join(" / ") || "N/D",
        exactHit: model.exactScore?.hit ?? "N/D",
        realScorePct: model.exactScore?.realScoreProbabilityPct ?? "N/D",
        expectedHome: model.expectedGoalsVsObserved?.home?.predicted ?? "N/D",
        expectedAway: model.expectedGoalsVsObserved?.away?.predicted ?? "N/D",
        absoluteHomeError: model.expectedGoalsVsObserved?.home?.absoluteError ?? "N/D",
        absoluteAwayError: model.expectedGoalsVsObserved?.away?.absoluteError ?? "N/D",
        ...(model.reason ? { reason: model.reason } : {}),
      })));
    }
    console.log("N/D: campo no disponible en la predicción guardada; no significa cero. Se muestran todos los modos empatados. Si el resultado está entre ellos, el acierto queda indeterminado; si no está, es un fallo.");
    console.log("Los goles esperados se comparan con goles observados, no con xG reales. --json incluye comparaciones por equipo, totales y campos de validación existentes.");
    console.log("Preview de solo lectura: sin recalcular simulaciones ni escribir en Supabase.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
