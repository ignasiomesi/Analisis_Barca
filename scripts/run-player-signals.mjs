import { loadEnv } from "./lib/goal-api.mjs";

import {
  normalizeSportmonksPlayerStats,
} from "./lib/sportmonks-player-normalizer.mjs";

import {
  analyzePlayerEngine,
} from "../src/lib/players/player-engine.ts";

import {
  buildPlayersSignals,
} from "../src/lib/players/player-signals.ts";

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

// =========================================================
// FECHAS
// =========================================================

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
    .slice(
      0,
      MAX_MATCHES
    );
}

// =========================================================
// FIXTURE → RECORDS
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

          rawStats,
        };
      }
    );
}

// =========================================================
// FORMATOS
// =========================================================

function formatValue(metric) {
  if (
    !metric ||
    metric.value === null
  ) {
    return "N/D";
  }

  return `${metric.value}`;
}

function formatTrend(trend) {
  if (
    !trend ||
    trend.direction ===
      "unavailable"
  ) {
    return "N/D";
  }

  if (
    trend.direction === "up"
  ) {
    return "↑";
  }

  if (
    trend.direction === "down"
  ) {
    return "↓";
  }

  return "→";
}

function confidenceText(signal) {
  const quality =
    signal.confidence
      .sampleQuality;

  const coverage =
    signal.confidence
      .minimumCoveragePct;

  if (
    signal.status ===
      "unavailable" ||
    signal.status ===
      "not_applicable"
  ) {
    return "N/D";
  }

  return `${quality} / ${
    coverage ?? "?"
  }%`;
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
    "PLAYER SIGNALS · DATOS REALES"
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

  if (
    fixtures.length === 0
  ) {
    throw new Error(
      "No se encontraron fixtures terminados."
    );
  }

  console.log(
    `Partidos encontrados: ${fixtures.length}`
  );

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

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const playerEngine =
    analyzePlayerEngine(
      records
    );

  console.log(
    `Player Engine: ${playerEngine.version}`
  );

  console.log(
    `Jugadores: ${playerEngine.players.length}`
  );

  // =======================================================
  // PLAYER SIGNALS
  // =======================================================

  const playersSignals =
    buildPlayersSignals(
      playerEngine.players
    );

  console.log(
    `Signals Engine: ${
      playersSignals[0]?.version ??
      "N/D"
    }`
  );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN DE JUGADORES"
  );

  console.log(
    "========================================"
  );

  console.table(
    playerEngine.players
      .slice(0, 25)
      .map(
        player => {
          const signals =
            playersSignals.find(
              item =>
                item.player.id ===
                player.player.id
            );

          const shooting =
            signals?.signals.find(
              signal =>
                signal.key ===
                "shooting_threat"
            );

          const creation =
            signals?.signals.find(
              signal =>
                signal.key ===
                "creation"
            );

          const duels =
            signals?.signals.find(
              signal =>
                signal.key ===
                "duel_strength"
            );

          const defensive =
            signals?.signals.find(
              signal =>
                signal.key ===
                "defensive_activity"
            );

          return {
            jugador:
              player.player.name,

            posicion:
              player.player.position ??
              "N/D",

            min20:
              player.windows
                .last20
                .minutes,

            muestra:
              player.windows
                .last20
                .sampleQuality,

            tiros20:
              shooting?.primary
                ? formatValue(
                    shooting
                      .primary
                      .last20
                  )
                : "N/A",

            tiros5:
              shooting?.primary
                ? formatValue(
                    shooting
                      .primary
                      .last5
                  )
                : "N/A",

            tendenciaTiro:
              shooting?.primary
                ? formatTrend(
                    shooting
                      .primary
                      .trend5Vs20
                  )
                : "N/A",

            claves20:
              creation?.primary
                ? formatValue(
                    creation
                      .primary
                      .last20
                  )
                : "N/A",

            tendenciaCreacion:
              creation?.primary
                ? formatTrend(
                    creation
                      .primary
                      .trend5Vs20
                  )
                : "N/A",

            duelos:
              duels?.primary
                ? formatValue(
                    duels
                      .primary
                      .last20
                  )
                : "N/A",

            recuperaciones:
              defensive?.primary
                ? formatValue(
                    defensive
                      .primary
                      .last20
                  )
                : "N/A",
          };
        }
      )
  );

  // =======================================================
  // DETALLE DE JUGADORES CON MUESTRA ÚTIL
  // =======================================================

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PERFILES TÁCTICOS"
  );

  console.log(
    "========================================"
  );

  const relevantPlayers =
    playersSignals.filter(
      result => {
        const player =
          playerEngine.players.find(
            item =>
              item.player.id ===
              result.player.id
          );

        if (!player) {
          return false;
        }

        return (
          player.windows
            .last20
            .minutes >=
          450
        );
      }
    );

  for (
    const result
    of relevantPlayers
      .slice(0, 12)
  ) {
    const enginePlayer =
      playerEngine.players.find(
        player =>
          player.player.id ===
          result.player.id
      );

    console.log("");
    console.log(
      "----------------------------------------"
    );

    console.log(
      `${result.player.name} · ${
        result.player.position ??
        "N/D"
      }`
    );

    console.log(
      `Minutos últimos 20: ${
        enginePlayer?.windows
          .last20
          .minutes ??
        0
      }`
    );

    console.log(
      `Muestra: ${
        enginePlayer?.windows
          .last20
          .sampleQuality ??
        "N/D"
      }`
    );

    console.log("");

    for (
      const signal
      of result.signals
    ) {
      if (
        signal.status ===
          "not_applicable" ||
        signal.status ===
          "unavailable"
      ) {
        continue;
      }

      const primary =
        signal.primary;

      console.log(
        `[${signal.label}]`
      );

      console.log(
        `Estado: ${signal.status}`
      );

      if (primary) {
        console.log(
          `Principal: ${
            primary.label
          }`
        );

        console.log(
          `Últimos 5: ${
            formatValue(
              primary.last5
            )
          }`
        );

        console.log(
          `Últimos 10: ${
            formatValue(
              primary.last10
            )
          }`
        );

        console.log(
          `Últimos 20: ${
            formatValue(
              primary.last20
            )
          }`
        );

        console.log(
          `Tendencia 5 vs 20: ${
            formatTrend(
              primary
                .trend5Vs20
            )
          } ${
            primary
              .trend5Vs20
              .direction
          }`
        );
      }

      console.log(
        `Confianza: ${
          confidenceText(
            signal
          )
        }`
      );

      console.log("");
    }
  }

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PLAYER SIGNALS EJECUTADO ✅"
  );

  console.log(
    "========================================"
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