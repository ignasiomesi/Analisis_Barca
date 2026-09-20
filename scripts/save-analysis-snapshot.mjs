import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/goal-api.mjs";

import { analyzeSnapshot } from "../src/lib/statistics/core.ts";
import { readStatisticalSnapshot } from "../src/lib/statistics/read-snapshot.ts";

import {
  simulateMatch,
} from "../src/lib/simulation/match-simulator.ts";

loadEnv();

if (
  !process.env.SUPABASE_URL ||
  !process.env.SUPABASE_SECRET_KEY
) {
  throw new Error(
    "Falta configuración de Supabase"
  );
}

const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      persistSession: false,
    },
  }
);

const ITERATIONS =
  10_000;

const force =
  process.argv.includes(
    "--force"
  );

try {
  const snapshot =
    await readStatisticalSnapshot(
      db
    );

  const currentAnalysis =
    analyzeSnapshot(
      snapshot
    );

  const partidoId =
    currentAnalysis
      .nextMatch.id;

  const motorVersion =
    currentAnalysis.version;

  const {
    data: existing,
    error: existingError,
  } =
    await db
      .from(
        "analisis_historial"
      )
      .select(
        `
        id,
        partido_id,
        snapshot_at,
        prematch,
        resultado_real,
        validacion,
        validado_at
        `
      )
      .eq(
        "partido_id",
        partidoId
      )
      .eq(
        "motor_version",
        motorVersion
      )
      .maybeSingle();

  if (
    existingError
  ) {
    throw existingError;
  }

  if (
    existing?.resultado_real ||
    existing?.validado_at
  ) {
    throw new Error(
      "Este partido ya fue validado. El snapshot histórico no será sobrescrito."
    );
  }

  /*
   * Si existe un snapshot previo,
   * usamos exactamente ese análisis
   * congelado.
   *
   * No queremos recalcular la previa
   * histórica con información nueva.
   */
  const frozenAnalysis =
    existing?.prematch
      ? {
          ...existing.prematch,
        }
      : currentAnalysis;

  /*
   * Quitamos de la entrada cualquier
   * bloque de simulaciones previo.
   *
   * simulateMatch solamente necesita
   * el análisis estadístico.
   */
  delete frozenAnalysis.simulation;
  delete frozenAnalysis.simulations;

  const newSimulation =
    simulateMatch(
      frozenAnalysis,
      ITERATIONS
    );

  /*
   * Recuperamos simulaciones históricas
   * ya existentes.
   */
  const existingSimulations =
    existing?.prematch
      ?.simulations &&
    typeof existing
      .prematch
      .simulations ===
      "object"
      ? {
          ...existing
            .prematch
            .simulations,
        }
      : {};

  /*
   * Compatibilidad:
   *
   * Nuestro primer snapshot guardaba
   * simulation-v1 directamente en
   * prematch.simulation.
   *
   * Lo copiamos al nuevo historial
   * versionado.
   */
  const legacySimulation =
    existing?.prematch
      ?.simulation;

  if (
    legacySimulation?.version &&
    !existingSimulations[
      legacySimulation.version
    ]
  ) {
    existingSimulations[
      legacySimulation.version
    ] =
      legacySimulation;
  }

  /*
   * Añadimos la versión actual.
   */
  const simulations = {
    ...existingSimulations,

    [newSimulation.version]:
      newSimulation,
  };

  /*
   * Dejamos "simulation" apuntando
   * a la versión actual para no romper
   * código antiguo.
   *
   * El historial real queda en
   * "simulations".
   */
  const prematch = {
    ...frozenAnalysis,

    simulation:
      newSimulation,

    simulations,
  };

  const now =
    new Date().toISOString();

  /*
   * SNAPSHOT YA EXISTENTE
   */
  if (
    existing
  ) {
    const {
      data,
      error,
    } =
      await db
        .from(
          "analisis_historial"
        )
        .update({
          prematch,

          /*
           * No cambiamos snapshot_at
           * salvo que explícitamente
           * usemos --force.
           */
          ...(force
            ? {
                snapshot_at:
                  now,
              }
            : {}),
        })
        .eq(
          "id",
          existing.id
        )
        .select(
          `
          id,
          partido_id,
          snapshot_at
          `
        )
        .single();

    if (
      error
    ) {
      throw error;
    }

    printSnapshot({
      analysis:
        frozenAnalysis,

      simulation:
        newSimulation,

      simulations,

      partidoId:
        data.partido_id,

      motorVersion,

      snapshotAt:
        data.snapshot_at,

      updated:
        true,

      forced:
        force,
    });

    process.exit(
      0
    );
  }

  /*
   * PRIMER SNAPSHOT
   */
  const payload = {
    partido_id:
      partidoId,

    equipo_id:
      currentAnalysis
        .barcelona
        .team.id,

    rival_id:
      currentAnalysis
        .rival
        .team.id,

    motor_version:
      motorVersion,

    snapshot_at:
      now,

    prematch,
  };

  const {
    data,
    error,
  } =
    await db
      .from(
        "analisis_historial"
      )
      .insert(
        payload
      )
      .select(
        `
        id,
        partido_id,
        snapshot_at
        `
      )
      .single();

  if (
    error
  ) {
    throw error;
  }

  printSnapshot({
    analysis:
      currentAnalysis,

    simulation:
      newSimulation,

    simulations,

    partidoId:
      data.partido_id,

    motorVersion,

    snapshotAt:
      data.snapshot_at,
  });

} catch (
  error
) {
  console.error(
    ""
  );

  console.error(
    error instanceof Error
      ? error.message
      : "No se pudo guardar el snapshot"
  );

  process.exitCode =
    1;
}

function printSnapshot({
  analysis,
  simulation,
  simulations,
  partidoId,
  motorVersion,
  snapshotAt,
  updated = false,
  forced = false,
}) {
  console.log(
    ""
  );

  console.log(
    "========================================"
  );

  if (
    forced
  ) {
    console.log(
      "SNAPSHOT REGENERADO"
    );
  } else if (
    updated
  ) {
    console.log(
      "SNAPSHOT ACTUALIZADO CON NUEVO MODELO"
    );
  } else {
    console.log(
      "SNAPSHOT PREPARTIDO GUARDADO"
    );
  }

  console.log(
    "========================================"
  );

  console.log(
    `${analysis.nextMatch.home.nombre} vs ${analysis.nextMatch.away.nombre}`
  );

  console.log(
    `Partido ID: ${partidoId}`
  );

  console.log(
    `Motor estadístico: V${motorVersion}`
  );

  console.log(
    `Motor actual: ${simulation.version}`
  );

  console.log(
    `Simulaciones: ${simulation.iterations.toLocaleString(
      "es-CL"
    )}`
  );

  console.log(
    `Snapshot original: ${snapshotAt}`
  );

  console.log(
    ""
  );

  console.log(
    "---------- MODELOS GUARDADOS ----------"
  );

  for (
    const version
    of Object.keys(
      simulations
    )
  ) {
    console.log(
      `✓ ${version}`
    );
  }

  console.log(
    ""
  );

  console.log(
    "---------- RESULTADO ----------"
  );

  console.log(
    `${analysis.nextMatch.home.nombre}: ${simulation.outcomes.homeWin.probabilityPct}%`
  );

  console.log(
    `Empate: ${simulation.outcomes.draw.probabilityPct}%`
  );

  console.log(
    `${analysis.nextMatch.away.nombre}: ${simulation.outcomes.awayWin.probabilityPct}%`
  );

  console.log(
    ""
  );

  console.log(
    "---------- GOLES ----------"
  );

  console.log(
    `${analysis.nextMatch.home.nombre}: ${simulation.expectedGoals.home}`
  );

  console.log(
    `${analysis.nextMatch.away.nombre}: ${simulation.expectedGoals.away}`
  );

  console.log(
    `Total: ${simulation.expectedGoals.total}`
  );

  console.log(
    ""
  );

  console.log(
    "---------- CÓRNERS ----------"
  );

  console.log(
    `${analysis.nextMatch.home.nombre}: ${simulation.expectedCorners.home ?? "N/D"}`
  );

  console.log(
    `${analysis.nextMatch.away.nombre}: ${simulation.expectedCorners.away ?? "N/D"}`
  );

  console.log(
    `Total: ${simulation.expectedCorners.total ?? "N/D"}`
  );

  console.log(
    ""
  );

  console.log(
    "---------- AMARILLAS ----------"
  );

  console.log(
    `${analysis.nextMatch.home.nombre}: ${simulation.expectedYellowCards.home ?? "N/D"}`
  );

  console.log(
    `${analysis.nextMatch.away.nombre}: ${simulation.expectedYellowCards.away ?? "N/D"}`
  );

  console.log(
    `Total: ${simulation.expectedYellowCards.total ?? "N/D"}`
  );

  console.log(
    ""
  );

  console.log(
    "La previa conserva el historial de versiones del simulador."
  );
}