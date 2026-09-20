import { loadEnv } from "./lib/goal-api.mjs";

import {
  normalizeSportmonksPlayerStats,
} from "./lib/sportmonks-player-normalizer.mjs";

import {
  analyzePlayerEngine,
} from "../src/lib/players/player-engine.ts";

loadEnv();

const token =
  process.env.SPORTMONKS_API_TOKEN;

if (!token) {
  throw new Error(
    "Falta SPORTMONKS_API_TOKEN en .env.local"
  );
}

const BASE_URL =
  "https://api.sportmonks.com/v3/football";

function getArg(name) {
  const prefix =
    `--${name}=`;

  const argument =
    process.argv.find(
      value =>
        value.startsWith(prefix)
    );

  return argument
    ? argument.slice(prefix.length)
    : null;
}

const teamId =
  String(
    getArg("team-id") ??
    process.env.SPORTMONKS_TEAM_ID ??
    "53"
  );

const MAX_MATCHES = 20;

function dateOnly(date) {
  return date
    .toISOString()
    .slice(0, 10);
}

const endDate =
  new Date();

const startDate =
  new Date(
    endDate.getTime() -
    450 *
      24 *
      60 *
      60 *
      1000
  );

const start =
  dateOnly(startDate);

const end =
  dateOnly(endDate);

// =========================================================
// SPORTMONKS
// =========================================================

function normalizeValue(data) {
  if (
    data === null ||
    data === undefined
  ) {
    return null;
  }

  if (
    typeof data === "number" ||
    typeof data === "string" ||
    typeof data === "boolean"
  ) {
    return data;
  }

  if (
    typeof data === "object" &&
    "value" in data
  ) {
    return data.value;
  }

  return data;
}

function playerStats(details = []) {
  const stats = {};

  for (const detail of details) {
    const code =
      detail?.type?.code ??
      detail?.type?.developer_name ??
      `type_${detail?.type_id ?? "unknown"}`;

    stats[code] =
      normalizeValue(
        detail?.data
      );
  }

  return stats;
}

async function requestPage(page) {
  const url =
    new URL(
      `${BASE_URL}/fixtures/between/${start}/${end}/${teamId}`
    );

  url.searchParams.set(
    "api_token",
    token
  );

  url.searchParams.set(
    "order",
    "desc"
  );

  url.searchParams.set(
    "per_page",
    "50"
  );

  url.searchParams.set(
    "page",
    String(page)
  );

  url.searchParams.set(
    "include",
    [
      "lineups.player",
      "lineups.details.type",
      "lineups.detailedposition",
    ].join(";")
  );

  const response =
    await fetch(url);

  if (!response.ok) {
    const body =
      await response.text();

    throw new Error(
      [
        `Sportmonks HTTP ${response.status}`,
        body.slice(0, 1500),
      ].join("\n")
    );
  }

  return response.json();
}

function isFinishedFixture(fixture) {
  return (
    fixture?.state_id === 5 ||
    Boolean(
      fixture?.result_info
    )
  );
}

async function loadFixtures() {
  const fixtures = [];

  let page = 1;

  while (
    page <= 5 &&
    fixtures.length < MAX_MATCHES
  ) {
    const payload =
      await requestPage(page);

    const current =
      Array.isArray(
        payload?.data
      )
        ? payload.data
        : [];

    for (const fixture of current) {
      if (
        !isFinishedFixture(
          fixture
        )
      ) {
        continue;
      }

      if (
        fixtures.some(
          item =>
            item.id === fixture.id
        )
      ) {
        continue;
      }

      fixtures.push(
        fixture
      );
    }

    if (
      !payload?.pagination?.has_more
    ) {
      break;
    }

    page += 1;
  }

  return fixtures
    .sort(
      (a, b) =>
        new Date(
          b.starting_at
        ).getTime() -
        new Date(
          a.starting_at
        ).getTime()
    )
    .slice(0, MAX_MATCHES);
}

// =========================================================
// FIXTURE → PLAYER ENGINE RECORDS
// =========================================================

function fixtureToRecords(fixture) {
  const lineups =
    Array.isArray(
      fixture.lineups
    )
      ? fixture.lineups
      : [];

  return lineups
    .filter(
      lineup =>
        String(
          lineup.team_id
        ) === teamId
    )
    .filter(
      lineup =>
        lineup.player_id !== null &&
        lineup.player_id !== undefined
    )
    .map(
      lineup => {
        const rawStats =
          playerStats(
            lineup.details
          );

        const stats =
          normalizeSportmonksPlayerStats(
            rawStats
          );

        const player =
          lineup.player ?? {};

        return {
          fixtureId:
            String(
              fixture.id
            ),

          date:
            fixture.starting_at,

          playerId:
            String(
              lineup.player_id
            ),

          playerName:
            player.display_name ??
            player.common_name ??
            lineup.player_name ??
            `Jugador ${lineup.player_id}`,

          position:
            lineup
              ?.detailedposition
              ?.name ??
            null,

          minutes:
            stats.minutos,

          stats,

          /*
           * Fundamental:
           * el Player Engine usa esto
           * para distinguir 0 de null.
           */
          rawStats,
        };
      }
    );
}

// =========================================================
// CONSOLA
// =========================================================

function metricValue(metric) {
  if (
    metric?.value === null ||
    metric?.value === undefined
  ) {
    return "N/D";
  }

  return `${metric.value} (${metric.coveragePct ?? 0}%)`;
}

function printWindow(
  result,
  windowName,
  title
) {
  console.log("");
  console.log(
    "========================================"
  );

  console.log(title);

  console.log(
    "========================================"
  );

  console.table(
    result.players
      .filter(
        player =>
          player.windows[
            windowName
          ].squadEntries > 0
      )
      .slice(0, 30)
      .map(
        player => {
          const window =
            player.windows[
              windowName
            ];

          return {
            jugador:
              player.player.name,

            posicion:
              player.player.position ??
              "N/D",

            apar:
              window.appearances,

            min:
              window.minutes,

            muestra:
              window.sampleQuality,

            rating:
              metricValue(
                window.metrics.rating
              ),

            "tiros/90":
              metricValue(
                window.metrics
                  .shotsPer90
              ),

            "arco/90":
              metricValue(
                window.metrics
                  .shotsOnTargetPer90
              ),

            "claves/90":
              metricValue(
                window.metrics
                  .keyPassesPer90
              ),

            "% pase":
              metricValue(
                window.metrics
                  .passAccuracyPct
              ),

            "duelos/90":
              metricValue(
                window.metrics
                  .duelsPer90
              ),

            "% duelos":
              metricValue(
                window.metrics
                  .duelWinPct
              ),

            "recup/90":
              metricValue(
                window.metrics
                  .recoveriesPer90
              ),
          };
        }
      )
  );
}

// =========================================================
// MAIN
// =========================================================

try {
  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PLAYER ENGINE · DATOS REALES"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Team ID: ${teamId}`
  );

  console.log(
    `Rango: ${start} → ${end}`
  );

  const fixtures =
    await loadFixtures();

  console.log(
    `Partidos encontrados: ${fixtures.length}`
  );

  if (
    fixtures.length === 0
  ) {
    throw new Error(
      "No se encontraron fixtures terminados."
    );
  }

  const records =
    fixtures.flatMap(
      fixture =>
        fixtureToRecords(
          fixture
        )
    );

  console.log(
    `Observaciones jugador/partido: ${records.length}`
  );

  const result =
    analyzePlayerEngine(
      records
    );

  console.log("");
  console.log(
    `Motor: ${result.version}`
  );

  console.log(
    `Partidos analizados: ${result.matchesAnalyzed}`
  );

  console.log(
    `Jugadores detectados: ${result.players.length}`
  );

  printWindow(
    result,
    "last5",
    "ÚLTIMOS 5"
  );

  printWindow(
    result,
    "last10",
    "ÚLTIMOS 10"
  );

  printWindow(
    result,
    "last20",
    "ÚLTIMOS 20"
  );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "EJEMPLO DE TENDENCIAS"
  );

  console.log(
    "========================================"
  );

  console.table(
    result.players
      .filter(
        player =>
          player.windows
            .last20
            .minutes >=
          450
      )
      .slice(0, 15)
      .map(
        player => ({
          jugador:
            player.player.name,

          minutos20:
            player.windows
              .last20
              .minutes,

          tiros5:
            player.windows
              .last5
              .metrics
              .shotsPer90
              .value,

          tiros20:
            player.windows
              .last20
              .metrics
              .shotsPer90
              .value,

          tendenciaTiros:
            player.trends
              .last5Vs20
              .shotsPer90
              .direction,

          claves5:
            player.windows
              .last5
              .metrics
              .keyPassesPer90
              .value,

          claves20:
            player.windows
              .last20
              .metrics
              .keyPassesPer90
              .value,

          tendenciaCreacion:
            player.trends
              .last5Vs20
              .keyPassesPer90
              .direction,
        })
      )
  );

  console.log("");
  console.log(
    "PLAYER ENGINE EJECUTADO CORRECTAMENTE ✅"
  );

  console.log(
    "No se guardó nada en Supabase."
  );
} catch (error) {
  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode = 1;
}