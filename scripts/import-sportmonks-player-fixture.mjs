import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/goal-api.mjs";

import {
  normalizeSportmonksPlayerStats,
  countAvailablePlayerStats,
} from "./lib/sportmonks-player-normalizer.mjs";

loadEnv();

const SOURCE = "sportmonks";

const BASE_URL =
  "https://api.sportmonks.com/v3/football";

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(name) {
  const prefix =
    `--${name}=`;

  const argument =
    process.argv.find(
      value =>
        value.startsWith(prefix)
    );

  if (!argument) {
    return null;
  }

  return argument.slice(
    prefix.length
  );
}

const writeMode =
  process.argv.includes(
    "--write"
  );

const token =
  process.env.SPORTMONKS_API_TOKEN;

const fixtureId =
  getArg("fixture-id") ??
  process.env.SPORTMONKS_FIXTURE_ID;

const partidoId =
  getArg("partido-id") ??
  process.env.SPORTMONKS_PARTIDO_ID ??
  null;

const rawTeamMap =
  getArg("team-map") ??
  process.env.SPORTMONKS_TEAM_MAP ??
  "";

// =========================================================
// VALIDACIONES INICIALES
// =========================================================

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

// =========================================================
// MAPEO EQUIPOS
// =========================================================

function parseTeamMap(value) {
  const map =
    new Map();

  if (!value.trim()) {
    return map;
  }

  const entries =
    value
      .split(",")
      .map(
        entry =>
          entry.trim()
      )
      .filter(Boolean);

  for (const entry of entries) {
    const [
      sportmonksId,
      localId,
    ] =
      entry
        .split(":")
        .map(
          part =>
            part.trim()
        );

    if (
      !sportmonksId ||
      !localId
    ) {
      throw new Error(
        [
          "SPORTMONKS_TEAM_MAP tiene un formato inválido.",
          "",
          "Formato esperado:",
          "SPORTMONKS_ID:LOCAL_ID,SPORTMONKS_ID:LOCAL_ID",
          "",
          "Ejemplo:",
          "273:5,53:8",
        ].join("\n")
      );
    }

    const localNumber =
      Number(localId);

    if (
      !Number.isInteger(
        localNumber
      )
    ) {
      throw new Error(
        `ID local inválido en team-map: ${localId}`
      );
    }

    map.set(
      String(
        sportmonksId
      ),
      localNumber
    );
  }

  return map;
}

const teamMap =
  parseTeamMap(
    rawTeamMap
  );

// =========================================================
// UTILIDADES DE SPORTMONKS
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

function playerStats(
  details = []
) {
  const stats = {};

  for (
    const detail
    of details
  ) {
    const code =
      detail?.type?.code ??
      detail?.type
        ?.developer_name ??
      `type_${
        detail?.type_id ??
        "unknown"
      }`;

    stats[code] =
      normalizeValue(
        detail?.data
      );
  }

  return stats;
}

function numberOrNull(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const parsed =
    Number(value);

  return Number.isFinite(
    parsed
  )
    ? parsed
    : null;
}

function stringOrNull(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return String(value);
}

// =========================================================
// CONSULTA FIXTURE
// =========================================================

async function requestFixture() {
  const url =
    new URL(
      `${BASE_URL}/fixtures/${fixtureId}`
    );

  url.searchParams.set(
    "api_token",
    token
  );

  url.searchParams.set(
    "include",
    [
      "participants",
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
        body.slice(
          0,
          1500
        ),
      ].join("\n")
    );
  }

  return response.json();
}

// =========================================================
// SUPABASE
// =========================================================

function createSupabase() {
  const supabaseUrl =
    process.env
      .NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL;

  const secretKey =
    process.env
      .SUPABASE_SECRET_KEY;

  if (!supabaseUrl) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL en .env.local"
    );
  }

  if (!secretKey) {
    throw new Error(
      "Falta SUPABASE_SECRET_KEY en .env.local"
    );
  }

  return createClient(
    supabaseUrl,
    secretKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

// =========================================================
// NORMALIZAR LINEUPS
// =========================================================

function preparePlayers(
  fixture
) {
  const lineups =
    Array.isArray(
      fixture.lineups
    )
      ? fixture.lineups
      : [];

  const players = [];

  const skipped = [];

  for (
    const lineup
    of lineups
  ) {
    if (
      lineup.player_id ===
        null ||
      lineup.player_id ===
        undefined
    ) {
      skipped.push({
        reason:
          "sin player_id",

        name:
          lineup.player_name ??
          "N/D",
      });

      continue;
    }

    const rawStats =
      playerStats(
        lineup.details
      );

    const normalized =
      normalizeSportmonksPlayerStats(
        rawStats
      );

    const player =
      lineup.player ?? {};

    players.push({
      externalPlayerId:
        String(
          lineup.player_id
        ),

      name:
        player.display_name ??
        player.common_name ??
        lineup.player_name ??
        `Jugador ${lineup.player_id}`,

      sportmonksTeamId:
        String(
          lineup.team_id
        ),

      jersey:
        numberOrNull(
          lineup.jersey_number
        ),

      lineupTypeId:
        numberOrNull(
          lineup.type_id
        ),

      positionId:
        numberOrNull(
          lineup.position_id
        ),

      detailedPosition:
        lineup
          .detailedposition
          ?.name ??
        null,

      formationField:
        stringOrNull(
          lineup
            .formation_field
        ),

      formationPosition:
        stringOrNull(
          lineup
            .formation_position
        ),

      rawPlayer: player,

      rawStats,

      normalized,

      availableStats:
        countAvailablePlayerStats(
          normalized
        ),
    });
  }

  return {
    players,
    skipped,
  };
}

// =========================================================
// PREVALIDACIÓN DE ESCRITURA
// =========================================================

async function validateWrite(
  supabase,
  players
) {
  if (!partidoId) {
    throw new Error(
      [
        "Para usar --write debes indicar el partido local.",
        "",
        "Ejemplo:",
        "--partido-id=99",
        "",
        "No se escribió nada.",
      ].join("\n")
    );
  }

  const numericPartidoId =
    Number(partidoId);

  if (
    !Number.isInteger(
      numericPartidoId
    )
  ) {
    throw new Error(
      `partido-id inválido: ${partidoId}`
    );
  }

  /*
   * Verificamos que el partido exista,
   * sin asumir nombres de otras columnas.
   */
  const {
    data: partido,
    error: partidoError,
  } =
    await supabase
      .from("partidos")
      .select("id")
      .eq(
        "id",
        numericPartidoId
      )
      .maybeSingle();

  if (partidoError) {
    throw partidoError;
  }

  if (!partido) {
    throw new Error(
      `No existe partido local con ID ${numericPartidoId}.`
    );
  }

  /*
   * Cada team_id de Sportmonks debe
   * estar asociado explícitamente
   * a un equipo de nuestra BD.
   *
   * No hacemos coincidencias por nombre
   * para evitar asociar mal un equipo.
   */
  const sportmonksTeamIds =
    [
      ...new Set(
        players.map(
          player =>
            player
              .sportmonksTeamId
        )
      ),
    ];

  const missingMappings =
    sportmonksTeamIds.filter(
      id =>
        !teamMap.has(id)
    );

  if (
    missingMappings.length >
    0
  ) {
    throw new Error(
      [
        "Faltan equivalencias de equipos.",
        "",
        `Sportmonks team IDs: ${missingMappings.join(", ")}`,
        "",
        "Usa por ejemplo:",
        '--team-map="273:5,53:8"',
        "",
        "Formato:",
        "SPORTMONKS_ID:ID_EQUIPO_SUPABASE",
        "",
        "No se escribió nada.",
      ].join("\n")
    );
  }

  const localTeamIds =
    [
      ...new Set(
        sportmonksTeamIds.map(
          id =>
            teamMap.get(id)
        )
      ),
    ];

  const {
    data: localTeams,
    error: teamsError,
  } =
    await supabase
      .from("equipos")
      .select("id")
      .in(
        "id",
        localTeamIds
      );

  if (teamsError) {
    throw teamsError;
  }

  const existingIds =
    new Set(
      (
        localTeams ??
        []
      ).map(
        team =>
          Number(team.id)
      )
    );

  const missingLocalTeams =
    localTeamIds.filter(
      id =>
        !existingIds.has(
          Number(id)
        )
    );

  if (
    missingLocalTeams.length >
    0
  ) {
    throw new Error(
      [
        "Hay IDs de equipos locales que no existen.",
        "",
        missingLocalTeams.join(
          ", "
        ),
        "",
        "No se escribió nada.",
      ].join("\n")
    );
  }

  return {
    numericPartidoId,
  };
}

// =========================================================
// JUGADOR + FUENTE
// =========================================================

async function findOrCreatePlayer(
  supabase,
  player
) {
  const {
    data: existingSource,
    error: sourceError,
  } =
    await supabase
      .from(
        "jugador_fuentes"
      )
      .select(
        "id,jugador_id"
      )
      .eq(
        "fuente",
        SOURCE
      )
      .eq(
        "external_id",
        player
          .externalPlayerId
      )
      .maybeSingle();

  if (sourceError) {
    throw sourceError;
  }

  const sourceRaw = {
    provider: SOURCE,

    external_player_id:
      player
        .externalPlayerId,

    name:
      player.name,

    sportmonks_team_id:
      player
        .sportmonksTeamId,

    player:
      player.rawPlayer,
  };

  /*
   * Ya conocemos al jugador.
   */
  if (existingSource) {
    const jugadorId =
      existingSource
        .jugador_id;

    const updatePlayer = {
      nombre:
        player.name,

      updated_at:
        new Date()
          .toISOString(),
    };

    if (
      player
        .detailedPosition
    ) {
      updatePlayer
        .posicion_principal =
        player
          .detailedPosition;
    }

    const {
      error:
        updatePlayerError,
    } =
      await supabase
        .from("jugadores")
        .update(
          updatePlayer
        )
        .eq(
          "id",
          jugadorId
        );

    if (
      updatePlayerError
    ) {
      throw updatePlayerError;
    }

    const {
      error:
        updateSourceError,
    } =
      await supabase
        .from(
          "jugador_fuentes"
        )
        .update({
          raw:
            sourceRaw,
        })
        .eq(
          "id",
          existingSource.id
        );

    if (
      updateSourceError
    ) {
      throw updateSourceError;
    }

    return {
      jugadorId,
      created: false,
    };
  }

  /*
   * Jugador nuevo.
   */
  const {
    data: newPlayer,
    error: playerError,
  } =
    await supabase
      .from("jugadores")
      .insert({
        nombre:
          player.name,

        posicion_principal:
          player
            .detailedPosition ??
          null,

        activo: true,
      })
      .select("id")
      .single();

  if (playerError) {
    throw playerError;
  }

  const {
    error:
      insertSourceError,
  } =
    await supabase
      .from(
        "jugador_fuentes"
      )
      .insert({
        jugador_id:
          newPlayer.id,

        fuente:
          SOURCE,

        external_id:
          player
            .externalPlayerId,

        raw:
          sourceRaw,
      });

  if (
    insertSourceError
  ) {
    throw insertSourceError;
  }

  return {
    jugadorId:
      newPlayer.id,

    created: true,
  };
}

// =========================================================
// PARTICIPACIÓN DEL JUGADOR
// =========================================================

async function upsertMatchPlayer(
  supabase,
  {
    player,
    jugadorId,
    numericPartidoId,
    localTeamId,
  }
) {
  const row = {
    partido_id:
      numericPartidoId,

    jugador_id:
      jugadorId,

    equipo_id:
      localTeamId,

    dorsal:
      player.jersey,

    lineup_type_id:
      player.lineupTypeId,

    position_id:
      player.positionId,

    posicion:
      player
        .detailedPosition,

    formation_field:
      player
        .formationField,

    formation_position:
      player
        .formationPosition,
  };

  const {
    data,
    error,
  } =
    await supabase
      .from(
        "partido_jugadores"
      )
      .upsert(
        row,
        {
          onConflict:
            "partido_id,jugador_id",
        }
      )
      .select("id")
      .single();

  if (error) {
    throw error;
  }

  return data.id;
}

// =========================================================
// ESTADÍSTICAS
// =========================================================

async function upsertPlayerStats(
  supabase,
  partidoJugadorId,
  normalized
) {
  const row = {
    partido_jugador_id:
      partidoJugadorId,

    ...normalized,
  };

  const {
    error,
  } =
    await supabase
      .from(
        "estadisticas_jugador_partido"
      )
      .upsert(
        row,
        {
          onConflict:
            "partido_jugador_id",
        }
      );

  if (error) {
    throw error;
  }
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
    "SPORTMONKS → JUGADORES"
  );

  console.log(
    "========================================"
  );

  console.log(
    writeMode
      ? "MODO: WRITE ⚠️"
      : "MODO: DRY RUN ✅"
  );

  console.log("");

  const payload =
    await requestFixture();

  const fixture =
    payload?.data;

  if (!fixture) {
    throw new Error(
      "Sportmonks no devolvió data para el fixture."
    );
  }

  console.log(
    `Fixture: ${fixture.id}`
  );

  console.log(
    `Partido: ${
      fixture.name ??
      "N/D"
    }`
  );

  console.log(
    `Fecha: ${
      fixture.starting_at ??
      "N/D"
    }`
  );

  const {
    players,
    skipped,
  } =
    preparePlayers(
      fixture
    );

  if (
    players.length === 0
  ) {
    throw new Error(
      "El fixture no contiene jugadores importables."
    );
  }

  const teamIds =
    [
      ...new Set(
        players.map(
          player =>
            player
              .sportmonksTeamId
        )
      ),
    ];

  console.log("");
  console.log(
    `Jugadores detectados: ${players.length}`
  );

  console.log(
    `Team IDs Sportmonks: ${teamIds.join(", ")}`
  );

  console.log("");

  console.table(
    players.map(
      player => ({
        playerId:
          player
            .externalPlayerId,

        jugador:
          player.name,

        teamId:
          player
            .sportmonksTeamId,

        dorsal:
          player.jersey,

        posicion:
          player
            .detailedPosition ??
          player
            .positionId ??
          "N/D",

        minutos:
          player
            .normalized
            .minutos,

        stats:
          player
            .availableStats,
      })
    )
  );

  if (
    skipped.length > 0
  ) {
    console.log("");
    console.log(
      `Omitidos: ${skipped.length}`
    );

    console.table(
      skipped
    );
  }

  /*
   * =======================================================
   * DRY RUN
   * =======================================================
   */

  if (!writeMode) {
    console.log("");
    console.log(
      "========================================"
    );

    console.log(
      "DRY RUN TERMINADO ✅"
    );

    console.log(
      "========================================"
    );

    console.log(
      "No se escribió nada en Supabase."
    );

    console.log("");
    console.log(
      "Para una importación real necesitaremos:"
    );

    console.log(
      "1. partido-id local"
    );

    console.log(
      "2. equivalencia de los team_id de Sportmonks con equipos de Supabase"
    );

    process.exit(0);
  }

  /*
   * =======================================================
   * WRITE
   * =======================================================
   */

  const supabase =
    createSupabase();

  /*
   * IMPORTANTÍSIMO:
   *
   * Validamos TODO lo necesario antes
   * de realizar la primera escritura.
   */
  const {
    numericPartidoId,
  } =
    await validateWrite(
      supabase,
      players
    );

  console.log("");
  console.log(
    "Prevalidación correcta."
  );

  console.log(
    `Partido local: ${numericPartidoId}`
  );

  console.log("");

  let createdPlayers = 0;

  let existingPlayers = 0;

  let importedStats = 0;

  let playersWithoutStats =
    0;

  for (
    const [
      index,
      player,
    ]
    of players.entries()
  ) {
    const localTeamId =
      teamMap.get(
        player
          .sportmonksTeamId
      );

    console.log(
      `[${index + 1}/${players.length}] ${player.name}`
    );

    const {
      jugadorId,
      created,
    } =
      await findOrCreatePlayer(
        supabase,
        player
      );

    if (created) {
      createdPlayers += 1;
    } else {
      existingPlayers += 1;
    }

    const partidoJugadorId =
      await upsertMatchPlayer(
        supabase,
        {
          player,
          jugadorId,
          numericPartidoId,
          localTeamId,
        }
      );

    /*
     * Incluso si el jugador tiene 0 métricas,
     * guardamos raw_stats = {}.
     *
     * Su presencia en partido_jugadores sigue
     * siendo información útil: estaba en
     * alineación/convocatoria.
     */
    await upsertPlayerStats(
      supabase,
      partidoJugadorId,
      player.normalized
    );

    if (
      player
        .availableStats >
      0
    ) {
      importedStats += 1;
    } else {
      playersWithoutStats +=
        1;
    }
  }

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "IMPORTACIÓN TERMINADA ✅"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Jugadores nuevos: ${createdPlayers}`
  );

  console.log(
    `Jugadores ya existentes: ${existingPlayers}`
  );

  console.log(
    `Con estadísticas: ${importedStats}`
  );

  console.log(
    `Sin estadísticas: ${playersWithoutStats}`
  );

  console.log(
    `Partido local: ${numericPartidoId}`
  );

  console.log("");
  console.log(
    "La operación es idempotente:"
  );

  console.log(
    "si se ejecuta nuevamente para el mismo partido, actualiza los registros en vez de duplicarlos."
  );

} catch (error) {
  console.error("");
  console.error(
    "IMPORTACIÓN ABORTADA"
  );

  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode = 1;
}