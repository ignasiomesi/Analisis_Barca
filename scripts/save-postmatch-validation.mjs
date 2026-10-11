import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./lib/goal-api.mjs";
import { savePostmatchValidation } from "./lib/postmatch-persistence.mjs";

try {
  const args = process.argv.slice(2);
  const ids = args.filter(arg => arg.startsWith("--match-id="));
  if (ids.length !== 1 || args.some(arg => !/^--match-id=\d+$/.test(arg) && !["--preview", "--write", "--json"].includes(arg)) ||
      (args.includes("--preview") && args.includes("--write"))) {
    throw new Error("Usage: node scripts/save-postmatch-validation.mjs --match-id=99 [--preview | --write] [--json]");
  }
  const matchId = Number(ids[0].split("=")[1]);
  const write = args.includes("--write");
  loadEnv();
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase configuration");
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(30000) }) },
  });
  const result = await savePostmatchValidation({ db, matchId, write });
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`${write ? "WRITE" : "PREVIEW"} · Partido ${matchId} · Historial ${result.historyId} · ${result.action}`);
    if (result.payload) {
      const { validacion: validation } = result.payload;
      console.log(`Resultado real: ${validation.actual.score} · 1X2: ${validation.actual.outcome} · Evaluación: ${validation.evaluatedAt}`);
      console.table(Object.entries(validation.models).map(([model, value]) => ({
        modelo: model,
        prediccion1X2: value.outcome.predicted?.join(" / ") ?? "N/D",
        acierto1X2: value.outcome.hit ?? "N/D",
        marcador: value.exactScore.mostLikely.map(row => row.score).join(" / "),
        aciertoExacto: value.exactScore.hit ?? "N/D",
        probResultadoPct: value.outcome.realOutcomeProbabilityPct ?? "N/D",
        probMarcadorPct: value.exactScore.realScoreProbabilityPct ?? "N/D",
        golesEsperados: `${value.expectedGoalsVsObserved.home.predicted} / ${value.expectedGoalsVsObserved.away.predicted}`,
        errorAbsoluto: `${value.expectedGoalsVsObserved.home.absoluteError} / ${value.expectedGoalsVsObserved.away.absoluteError}`,
      })));
    }
    if (result.reason) console.log(result.reason);
    console.log(result.written ? "Validación guardada. Predicciones congeladas intactas." : "No se escribió nada en Supabase. N/D representa datos no disponibles; se guarda null.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
