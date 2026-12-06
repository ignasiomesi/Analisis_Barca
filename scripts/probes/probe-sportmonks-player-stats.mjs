import { loadEnv } from "../lib/goal-api.mjs";
import {
  normalizeSportmonksPlayerStats,
  countAvailablePlayerStats,
} from "../lib/sportmonks-player-normalizer.mjs";

loadEnv();

const token =
  process.env.SPORTMONKS_API_TOKEN;

const fixtureId =
  process.env.SPORTMONKS_FIXTURE_ID;

if (!token) {
  throw new Error(
    "Falta SPORTMONKS_API_TOKEN en .env.local"
  );
}

if (!fixtureId) {
  throw new Error(
    "Falta SPORTMONKS_FIXTURE_ID en .env.local"
  );
}

const BASE_URL =
  "https://api.sportmonks.com/v3/football";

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

async function requestFixture() {
  const url =
    new URL(
      `${BASE_URL}/fixtures/${fixtureId}`
    );

  url.searchParams.set(
    "api_token",
    token
  );

  /*
   * Para la prueba pedimos:
   *
   * - jugadores/alineaciones
   * - estadísticas individuales
   * - posición detallada
   * - formación de ambos equipos
   *
   * No persistimos nada todavía.
   */
  url.searchParams.set(
    "include",
    [
      "lineups.player",
      "lineups.details.type",
      "lineups.detailedposition",
      "formations",
    ].join(";")
  );

  const response =
    await fetch(url);

  if (!response.ok) {
    const body =
      await response.text();

    throw new Error(
      [
        `Sportmonks respondió HTTP ${response.status}.`,
        body.slice(0, 1000),
      ].join("\n")
    );
  }

  return response.json();
}

try {
  const payload =
    await requestFixture();

  const fixture =
    payload?.data;

  if (!fixture) {
    throw new Error(
      "Sportmonks no devolvió data para el fixture."
    );
  }

  const lineups =
    Array.isArray(
      fixture.lineups
    )
      ? fixture.lineups
      : [];

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "SPORTMONKS · PRUEBA DE JUGADORES"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Fixture ID: ${fixture.id}`
  );

  console.log(
    `Partido: ${fixture.name ?? "N/D"}`
  );

  console.log(
    `Fecha: ${fixture.starting_at ?? "N/D"}`
  );

  console.log(
    `Jugadores encontrados: ${lineups.length}`
  );

  console.log(
    `Formaciones encontradas: ${
      Array.isArray(
        fixture.formations
      )
        ? fixture.formations.length
        : 0
    }`
  );

  console.log("");

  if (
    lineups.length === 0
  ) {
    console.log(
      "No llegaron alineaciones."
    );

    process.exit(0);
  }

  /*
   * Descubrimos todos los tipos
   * estadísticos realmente presentes.
   */
  const statisticTypes =
    new Map();

  for (
    const lineup of lineups
  ) {
    for (
      const detail
      of lineup.details ?? []
    ) {
      const type =
        detail.type;

      if (!type) {
        continue;
      }

      statisticTypes.set(
        type.id,
        {
          id:
            type.id,

          name:
            type.name,

          code:
            type.code,

          developerName:
            type.developer_name,

          group:
            type.stat_group,
        }
      );
    }
  }

  console.log(
    "========== TIPOS DE ESTADÍSTICA =========="
  );

  console.table(
    [
      ...statisticTypes.values(),
    ].sort(
      (a, b) =>
        a.id - b.id
    )
  );

  console.log("");
  console.log(
    "========== JUGADORES =========="
  );

  /*
   * Creamos la representación del jugador
   * y normalizamos sus estadísticas.
   */
  const players =
    lineups.map(
      lineup => {
        const player =
          lineup.player ?? {};

        const stats =
          playerStats(
            lineup.details
          );

        const normalized =
          normalizeSportmonksPlayerStats(
            stats
          );

        const availableStats =
          countAvailablePlayerStats(
            normalized
          );

        return {
          playerId:
            lineup.player_id,

          player:
            player.display_name ??
            player.common_name ??
            lineup.player_name ??
            "N/D",

          teamId:
            lineup.team_id,

          jersey:
            lineup.jersey_number,

          lineupTypeId:
            lineup.type_id,

          positionId:
            lineup.position_id,

          detailedPosition:
            lineup
              .detailedposition
              ?.name ??
            null,

          formationField:
            lineup.formation_field,

          formationPosition:
            lineup.formation_position,

          stats,

          normalized,

          availableStats,
        };
      }
    );

  /*
   * Vista resumida.
   *
   * rawStats:
   * cantidad de estadísticas recibidas desde Sportmonks.
   *
   * normalizedStats:
   * cantidad de métricas que nuestro modelo pudo interpretar.
   */
  console.table(
    players.map(
      player => ({
        playerId:
          player.playerId,

        player:
          player.player,

        teamId:
          player.teamId,

        jersey:
          player.jersey,

        lineupTypeId:
          player.lineupTypeId,

        position:
          player.detailedPosition ??
          player.positionId,

        field:
          player.formationField,

        rawStats:
          Object.keys(
            player.stats
          ).length,

        normalizedStats:
          player.availableStats,
      })
    )
  );

  console.log("");
  console.log(
    "========== DETALLE POR JUGADOR =========="
  );

  for (
    const player of players
  ) {
    console.log("");
    console.log(
      "----------------------------------------"
    );

    console.log(
      `--- ${player.player} (#${player.jersey ?? "?"}) ---`
    );

    console.log(
      `Player ID: ${player.playerId}`
    );

    console.log(
      `Team ID: ${player.teamId}`
    );

    console.log(
      `Lineup type: ${player.lineupTypeId}`
    );

    console.log(
      `Posición: ${
        player.detailedPosition ??
        player.positionId ??
        "N/D"
      }`
    );

    console.log(
      `Campo: ${
        player.formationField ??
        "N/D"
      }`
    );

    console.log(
      `Posición formación: ${
        player.formationPosition ??
        "N/D"
      }`
    );

    console.log(
      `Estadísticas originales: ${
        Object.keys(
          player.stats
        ).length
      }`
    );

    console.log(
      `Métricas normalizadas disponibles: ${
        player.availableStats
      }`
    );

    /*
     * Primero mostramos el JSON original.
     */
    console.log("");
    console.log(
      "SPORTMONKS ORIGINAL:"
    );

    console.log(
      JSON.stringify(
        player.stats,
        null,
        2
      )
    );

    /*
     * Luego mostramos nuestro formato.
     *
     * raw_stats se omite de esta impresión
     * porque sería repetir todo el JSON anterior.
     */
    const {
      raw_stats,
      ...normalizedWithoutRaw
    } =
      player.normalized;

    console.log("");
    console.log(
      "NORMALIZADO:"
    );

    console.log(
      JSON.stringify(
        normalizedWithoutRaw,
        null,
        2
      )
    );
  }

  /*
   * Pequeña validación final.
   */
  const playersWithStats =
    players.filter(
      player =>
        player.availableStats > 0
    );

  const playersWithoutStats =
    players.filter(
      player =>
        player.availableStats === 0
    );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN DE NORMALIZACIÓN"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Jugadores totales: ${players.length}`
  );

  console.log(
    `Con estadísticas: ${playersWithStats.length}`
  );

  console.log(
    `Sin estadísticas: ${playersWithoutStats.length}`
  );

  if (
    playersWithoutStats.length > 0
  ) {
    console.log("");
    console.log(
      "Jugadores sin estadísticas:"
    );

    for (
      const player
      of playersWithoutStats
    ) {
      console.log(
        `- ${player.player}`
      );
    }
  }

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PRUEBA TERMINADA"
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
      : "Error desconocido consultando Sportmonks"
  );

  process.exitCode = 1;
}