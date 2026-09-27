import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/goal-api.mjs";
import {
  getPendingModels,
  isValidatedRecord,
  matchHasStarted,
  mergeSimulationHistory,
  MODEL_VERSIONS,
  persistAnalysisSnapshot,
} from "./lib/analysis-snapshot-helpers.mjs";

import { analyzeSnapshot } from "../src/lib/statistics/core.ts";
import { readStatisticalSnapshot } from "../src/lib/statistics/read-snapshot.ts";
import { simulateMatchV12 } from "../src/lib/simulation/match-simulator-v1-2.ts";
import { simulateMatchDixonColes } from "../src/lib/simulation/dixon-coles-simulator.ts";
import { simulateMatchRecencyPoisson } from "../src/lib/simulation/recency-poisson-simulator.ts";
import { simulateMatchBootstrap } from "../src/lib/simulation/bootstrap-simulator.ts";

const ITERATIONS = 10_000;
const MAX_STATISTICAL_AGE_MS = 6 * 60 * 60 * 1000;
const isPreview = process.argv.includes("--preview");

loadEnv();

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Falta configuración de Supabase");
}

const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

try {
  let snapshot;
  let analysis;

  try {
    snapshot = await readStatisticalSnapshot(db);
    analysis = analyzeSnapshot(snapshot);
  } catch (error) {
    const reason = error instanceof Error
      ? error.message
      : "no se pudo obtener la ventana estadística";
    printPending(MODEL_VERSIONS, reason);
    process.exit(0);
  }

  const nextMatch = analysis.nextMatch;
  const now = Date.now();

  if (
    matchHasStarted(
      {
        date: snapshot.proximo.fecha,
        status: snapshot.proximo.estado,
      },
      now,
    )
  ) {
    console.log(
      `Predicción prepartido bloqueada: el encuentro ${nextMatch.id} ya comenzó, terminó o no tiene una fecha de inicio válida.`,
    );
    process.exit(0);
  }

  const partidoId = nextMatch.id;
  const motorVersion = analysis.version;
  const { data: history, error: historyError } = await db
    .from("analisis_historial")
    .select(
      "id, partido_id, motor_version, snapshot_at, prematch, resultado_real, validacion, validado_at",
    )
    .eq("partido_id", partidoId)
    .order("snapshot_at", { ascending: false });

  if (historyError) {
    throw historyError;
  }

  const records = history ?? [];
  const validatedRecord = records.find(isValidatedRecord);

  if (validatedRecord) {
    console.log(
      "Este partido ya tiene un registro validado. No se modificó ningún snapshot histórico.",
    );
    process.exit(0);
  }

  const existing = records.find(
    record => String(record.motor_version) === String(motorVersion),
  );
  const existingPrematch = existing?.prematch ?? {};
  const existingSimulations = {
    ...(existingPrematch.simulations ?? {}),
  };

  if (
    existingPrematch.simulation?.version &&
    !existingSimulations[existingPrematch.simulation.version]
  ) {
    existingSimulations[existingPrematch.simulation.version] =
      existingPrematch.simulation;
  }

  const pendingVersions = getPendingModels(existingSimulations);

  if (pendingVersions.length === 0) {
    console.log(
      `Snapshot ya completo para el partido ${partidoId}. No hubo cambios.`,
    );
    printSavedModels(existingSimulations);
    process.exit(0);
  }

  const statisticalUpdatedAt = Date.parse(
    analysis.snapshotUpdatedAt ?? "",
  );
  const statisticalAge = now - statisticalUpdatedAt;

  if (
    !Number.isFinite(statisticalUpdatedAt) ||
    statisticalAge > MAX_STATISTICAL_AGE_MS ||
    statisticalAge < -5 * 60 * 1000
  ) {
    printPending(
      pendingVersions,
      `la ventana estadística no es una captura actual (actualizada: ${analysis.snapshotUpdatedAt ?? "desconocida"}; antigüedad máxima permitida: 6 horas)`,
    );
    process.exit(0);
  }

  let tacticalAnalysis = null;
  let tacticalFailure = null;

  try {
    const { getLiveTacticalAnalysis } = await import(
      "../src/lib/tactics/live-matchup-analysis.ts"
    );
    const currentTacticalAnalysis = await getLiveTacticalAnalysis();
    const matchTeamIds = new Set([
      String(nextMatch.home.id),
      String(nextMatch.away.id),
    ]);
    const tacticalTeamIds = new Set([
      String(currentTacticalAnalysis.teamA.id),
      String(currentTacticalAnalysis.teamB.id),
    ]);

    if (
      matchTeamIds.size !== tacticalTeamIds.size ||
      [...matchTeamIds].some(id => !tacticalTeamIds.has(id))
    ) {
      throw new Error(
        "el análisis táctico no corresponde a los dos equipos del próximo partido",
      );
    }

    tacticalAnalysis = currentTacticalAnalysis;
  } catch (error) {
    tacticalFailure = error instanceof Error
      ? error.message
      : "faltan entradas tácticas válidas";
  }

  const capturedAt = new Date().toISOString();
  const inputCaptureId = randomUUID();
  const inputCapture = {
    id: inputCaptureId,
    capturedAt,
    matchId: partidoId,
    statisticalSnapshotUpdatedAt: analysis.snapshotUpdatedAt,
    tacticalGeneratedAt: tacticalAnalysis?.generatedAt ?? null,
    statisticalAnalysis: analysis,
    tacticalAnalysis,
    tacticalFailure,
  };

  const modelRunners = {
    "simulation-v1.2": () => {
      if (!tacticalAnalysis) {
        throw new Error(tacticalFailure ?? "faltan entradas tácticas válidas");
      }
      return simulateMatchV12(analysis, tacticalAnalysis, ITERATIONS);
    },
    "dixon-coles-v1": () =>
      simulateMatchDixonColes(analysis, ITERATIONS),
    "recency-poisson-v1": () =>
      simulateMatchRecencyPoisson(analysis, ITERATIONS),
    "historical-bootstrap-v1": () =>
      simulateMatchBootstrap(analysis, ITERATIONS),
  };
  const additions = {};
  const modelErrors = {};

  for (const version of pendingVersions) {
    try {
      const result = modelRunners[version]();

      if (result.version !== version) {
        throw new Error(
          `El motor devolvió la versión ${result.version ?? "desconocida"}`,
        );
      }

      additions[version] = {
        ...result,
        generatedAt: new Date().toISOString(),
        inputCaptureId,
        inputsUsed: version === "simulation-v1.2"
          ? ["statistics", "tactics"]
          : ["statistics"],
      };
    } catch (error) {
      modelErrors[version] = error instanceof Error
        ? error.message
        : "faltan entradas válidas";
    }
  }

  const pendingAfterGeneration = pendingVersions.filter(
    version => !additions[version],
  );

  for (const version of pendingAfterGeneration) {
    console.warn(`Pendiente ${version}: ${modelErrors[version]}`);
  }

  if (Object.keys(additions).length === 0) {
    console.log("No hay predicciones listas para guardar.");
    process.exit(0);
  }

  const basePrematch = existing?.prematch ?? analysis;
  const merged = mergeSimulationHistory(
    basePrematch,
    additions,
    inputCapture,
  );

  const insertPayload = {
    partido_id: partidoId,
    equipo_id: analysis.barcelona.team.id,
    rival_id: analysis.rival.team.id,
    motor_version: motorVersion,
    snapshot_at: capturedAt,
    prematch: merged.prematch,
  };
  const persistence = await persistAnalysisSnapshot({
    db,
    preview: isPreview,
    changed: merged.changed,
    existing,
    prematch: merged.prematch,
    insertPayload,
  });

  if (persistence.action === "preview") {
    console.log(
      `PREVIEW: se generarían ${Object.keys(additions).length} predicciones para ${nextMatch.home.nombre} vs ${nextMatch.away.nombre}; no se escribió en Supabase.`,
    );
    printSavedModels({ ...existingSimulations, ...additions });
  } else if (!persistence.written) {
    console.log("No hay cambios en el snapshot; no se escribió en Supabase.");
  } else if (persistence.action === "updated") {
    console.log(
      `Snapshot actualizado de forma aditiva para el partido ${partidoId}.`,
    );
    printSavedModels(merged.prematch.simulations);
  } else {
    console.log(`Snapshot prepartido creado para el partido ${partidoId}.`);
    printSavedModels(merged.prematch.simulations);
  }

  if (pendingAfterGeneration.length > 0) {
    printPending(
      pendingAfterGeneration,
      "faltan entradas requeridas o el motor no pudo generar una salida válida",
    );
  }
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : "No se pudo guardar el snapshot",
  );
  process.exitCode = 1;
}

function printSavedModels(simulations) {
  console.log("Modelos presentes:");

  for (const version of MODEL_VERSIONS) {
    const prediction = simulations[version];
    if (prediction) {
      console.log(`- ${version}: ${prediction.generatedAt ?? "fecha no registrada (histórico)"}`);
    }
  }
}

function printPending(versions, reason) {
  console.warn(`Modelos pendientes (${reason}):`);

  for (const version of versions) {
    console.warn(`- ${version}`);
  }
}
