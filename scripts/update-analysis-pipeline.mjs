import {
  spawnSync,
} from "node:child_process";

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(name) {
  const prefix =
    `--${name}=`;

  const argument =
    process.argv.find(
      value =>
        value.startsWith(
          prefix
        )
    );

  return argument
    ? argument.slice(
        prefix.length
      )
    : null;
}

const WRITE =
  process.argv.includes(
    "--write"
  );

const explicitPreview =
  process.argv.includes(
    "--preview"
  );

if (
  WRITE &&
  explicitPreview
) {
  throw new Error(
    "No puedes utilizar --write y --preview al mismo tiempo."
  );
}

const requestedLimit =
  Number(
    getArg("limit") ??
    "20"
  );

const LIMIT =
  Number.isFinite(
    requestedLimit
  )
    ? Math.max(
        1,
        Math.min(
          20,
          Math.trunc(
            requestedLimit
          )
        )
      )
    : 20;

// =========================================================
// HELPERS
// =========================================================

function separator() {
  console.log(
    "========================================"
  );
}

// =========================================================
// DETECTAR PENDIENTES EN SALIDA DE UN PASO
// =========================================================

function outputHasPendingWarnings(
  output
) {
  /*
   * Los sincronizadores consideran los pendientes
   * recuperables como exit code 0.
   *
   * Eso es correcto porque:
   *
   * - no son errores fatales
   * - no queremos tumbar todo el pipeline
   * - podrán reintentarse después
   *
   * Pero el master sí debe distinguir entre:
   *
   * ✅ limpio
   * ⚠️ terminado con pendientes
   * ❌ error fatal
   */
  const warningPatterns = [
    /DRY RUN TERMINADO ⚠️/i,

    /SINCRONIZADAS ⚠️/i,

    /SINCRONIZACIÓN TERMINADA ⚠️/i,

    /COMPLETADO CON PENDIENTES/i,

    /Pendientes:\s*[1-9]\d*/i,

    /Pendientes por cuota:\s*[1-9]\d*/i,

    /Lineups pendientes omitidas:\s*[1-9]\d*/i,

    /partido\(s\) quedaron pendientes/i,

    /lineup\(s\) quedaron pendientes/i,

    /Modelos pendientes|Pendiente (simulation|dixon|recency|historical)/i,
    /Snapshots incompletos:\s*[1-9]\d*/i,
  ];

  return warningPatterns.some(
    pattern =>
      pattern.test(
        output
      )
  );
}

// =========================================================
// EJECUTAR PASO
// =========================================================

function runStep({
  number,
  title,
  args,
}) {
  console.log("");

  separator();

  console.log(
    `PASO ${number} · ${title}`
  );

  separator();

  console.log("");

  console.log(
    `> node ${args.join(" ")}`
  );

  console.log("");

  /*
   * Antes utilizábamos:
   *
   * stdio: "inherit"
   *
   * Eso mostraba perfectamente la salida,
   * pero impedía que el pipeline maestro
   * pudiera analizarla.
   *
   * Ahora capturamos stdout/stderr,
   * los mostramos igualmente en consola,
   * y luego analizamos si hubo pendientes.
   */
  const result =
    spawnSync(
      process.execPath,
      args,
      {
        cwd:
          process.cwd(),

        env:
          process.env,

        shell:
          false,

        encoding:
          "utf8",

        /*
         * Dejamos bastante margen para las
         * tablas y diagnósticos de los scripts.
         */
        maxBuffer:
          10 *
          1024 *
          1024,
      }
    );

  const stdout =
    result.stdout ??
    "";

  const stderr =
    result.stderr ??
    "";

  /*
   * Mostramos toda la salida del hijo
   * para conservar nuestros diagnósticos.
   */
  if (stdout) {
    process.stdout.write(
      stdout
    );
  }

  if (stderr) {
    process.stderr.write(
      stderr
    );
  }

  // =======================================================
  // ERROR DE EJECUCIÓN
  // =======================================================

  if (
    result.error
  ) {
    throw new Error(
      [
        `No se pudo ejecutar el paso ${number}.`,
        result.error.message,
      ].join(" ")
    );
  }

  // =======================================================
  // ERROR FATAL DEL SCRIPT
  // =======================================================

  if (
    result.status !==
    0
  ) {
    throw new Error(
      `El paso ${number} terminó con código ${result.status}.`
    );
  }

  // =======================================================
  // PASO TERMINADO, PERO ¿CON PENDIENTES?
  // =======================================================

  const combinedOutput =
    `${stdout}\n${stderr}`;

  const warning =
    outputHasPendingWarnings(
      combinedOutput
    );

  console.log("");

  console.log(
    warning
      ? `⚠️ PASO ${number} COMPLETADO CON PENDIENTES`
      : `✅ PASO ${number} COMPLETADO`
  );

  return {
    number,

    title,

    warning,
  };
}

// =========================================================
// MAIN
// =========================================================

function main() {
  console.log("");

  separator();

  console.log(
    "FC BARCELONA STATS · UPDATE ANALYSIS PIPELINE"
  );

  separator();

  console.log(
    `Modo: ${
      WRITE
        ? "WRITE ⚠️"
        : "PREVIEW / DRY RUN"
    }`
  );

  console.log(
    `Límite Player/Lineup: ${LIMIT}`
  );

  /*
   * Aquí guardaremos cómo terminó cada
   * fase para producir un resumen final
   * correcto.
   */
  const stepResults = [];

  /*
   * =======================================================
   * PASO 1
   *
   * Actualiza la ventana analítica:
   *
   * - últimos 20 del Barcelona
   * - próximo partido
   * - próximo rival
   * - últimos 20 del rival
   * - estadísticas
   * - eventos
   * - analisis_partidos
   *
   * En modo seguro utilizamos --preview.
   *
   * En modo WRITE se ejecuta el sincronizador normal.
   * =======================================================
   */

  const analysisArgs = [
    "scripts/sync-analysis-window.mjs",
  ];

  if (!WRITE) {
    analysisArgs.push(
      "--preview"
    );
  }

  stepResults.push(
    runStep({
      number:
        1,

      title:
        "ANALYSIS WINDOW",

      args:
        analysisArgs,
    })
  );

  /*
   * =======================================================
   * PASO 2
   *
   * Estadísticas individuales de jugadores:
   *
   * - Barcelona
   * - rival actual
   * - caché
   * - resolución automática
   * - tolerancia a partidos pendientes
   * =======================================================
   */

  const playerArgs = [
    "scripts/sync-api-football-player-window.mjs",

    "--role=all",

    `--limit=${LIMIT}`,
  ];

  if (WRITE) {
    playerArgs.push(
      "--write"
    );
  }

  stepResults.push(
    runStep({
      number:
        2,

      title:
        "PLAYER WINDOW",

      args:
        playerArgs,
    })
  );

  /*
   * =======================================================
   * PASO 3
   *
   * Alineaciones y estructura táctica:
   *
   * - XI inicial
   * - grid
   * - formation_field
   * - formation_position
   * - roles tácticos
   *
   * Requiere --experimental-strip-types porque importa
   * formation-role.ts directamente.
   * =======================================================
   */

  const lineupArgs = [
    "--experimental-strip-types",

    "scripts/sync-api-football-lineup-window.mjs",

    "--role=all",

    `--limit=${LIMIT}`,
  ];

  if (WRITE) {
    lineupArgs.push(
      "--write"
    );
  }

  stepResults.push(
    runStep({
      number:
        3,

      title:
        "LINEUP WINDOW",

      args:
        lineupArgs,
    })
  );

  /*
   * PASO 4
   *
   * Guarda los modelos actuales después de actualizar
   * estadísticas, jugadores y alineaciones.
   */
  const snapshotArgs = [
    "--conditions=react-server",

    "--import",

    "tsx",

    "scripts/save-analysis-snapshot.mjs",
  ];

  if (!WRITE) {
    snapshotArgs.push(
      "--preview"
    );
  }

  stepResults.push(
    runStep({
      number:
        4,

      title:
        "PRE-MATCH MODEL SNAPSHOTS",

      args:
        snapshotArgs,
    })
  );

  // PASO 5: guardar solamente en WRITE; en PREVIEW enumerar sin escrituras.
  stepResults.push(
    runStep({
      number: 5,
      title: "POST-MATCH VALIDATION",
      args: [
        "scripts/save-postmatch-validation.mjs",
        "--all",
        WRITE ? "--write" : "--preview",
      ],
    })
  );

  // =======================================================
  // RESULTADO GLOBAL
  // =======================================================

  const stepsWithWarnings =
    stepResults.filter(
      step =>
        step.warning
    );

  const hasWarnings =
    stepsWithWarnings.length >
    0;

  console.log("");

  separator();

  if (
    hasWarnings
  ) {
    console.log(
      WRITE
        ? "PIPELINE COMPLETADO CON PENDIENTES ⚠️"
        : "PIPELINE PREVIEW COMPLETADO CON PENDIENTES ⚠️"
    );
  } else {
    console.log(
      WRITE
        ? "PIPELINE COMPLETADO ✅"
        : "PIPELINE PREVIEW COMPLETADO ✅"
    );
  }

  separator();

  console.log("");

  // =======================================================
  // MENSAJE SEGÚN MODO
  // =======================================================

  if (!WRITE) {
    console.log(
      "Preview: Analysis, Player, Lineup, snapshots y validación postpartido no solicitaron escrituras en Supabase."
    );

    console.log(
      "Analysis Window se ejecutó utilizando --preview y el guardado de snapshots se ejecutó sin escritura."
    );
  } else if (
    hasWarnings
  ) {
    console.log(
      "Todos los pasos terminaron sin errores fatales, pero existen datos pendientes que podrán reintentarse en una ejecución futura."
    );
  } else {
    console.log(
      "Los cinco pasos del pipeline terminaron correctamente."
    );
  }

  // =======================================================
  // MOSTRAR PASOS CON PENDIENTES
  // =======================================================

  if (
    hasWarnings
  ) {
    console.log("");

    console.log(
      "Pasos con pendientes:"
    );

    for (
      const step
      of stepsWithWarnings
    ) {
      console.log(
        `- Paso ${step.number}: ${step.title}`
      );
    }
  }

  console.log("");

  console.log(
    "Orden ejecutado:"
  );

  console.log(
    "Analysis Window → Player Window → Lineup Window → Pre-match Snapshots → Post-match Validation"
  );
}

// =========================================================
// RUN
// =========================================================

try {
  main();
} catch (
  error
) {
  console.error("");

  separator();

  console.error(
    "PIPELINE ABORTADO ❌"
  );

  separator();

  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : String(error)
  );

  console.error("");

  console.error(
    "Los pasos posteriores no fueron ejecutados."
  );

  process.exitCode =
    1;
}
