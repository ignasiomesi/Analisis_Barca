import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
} from "./lib/goal-api.mjs";

import {
  analyzePlayerEngine,
} from "../src/lib/players/player-engine.ts";

import {
  buildPlayersSignals,
} from "../src/lib/players/player-signals.ts";

import {
  buildRecentTacticalRoleProfiles,
} from "../src/lib/tactics/recent-tactical-role.ts";

import {
  selectTacticalSquad,
} from "../src/lib/tactics/squad-selector.ts";

import {
  buildTacticalMatchupEngine,
} from "../src/lib/tactics/matchup-engine.ts";

loadEnv();

// =========================================================
// ENV
// =========================================================

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.SUPABASE_URL;

const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL) {
  throw new Error(
    "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_URL en .env.local"
  );
}

if (!SUPABASE_SECRET_KEY) {
  throw new Error(
    "Falta SUPABASE_SECRET_KEY en .env.local"
  );
}

// =========================================================
// SUPABASE
// =========================================================

const supabase =
  createClient(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession:
          false,

        autoRefreshToken:
          false,
      },
    }
  );

// =========================================================
// CONFIG
// =========================================================

const SOURCE =
  "api-football";

const MAX_MATCHES =
  20;

const MIN_MINUTES_20 =
  180;

// =========================================================
// HELPERS
// =========================================================

function normalizeName(
  value
) {
  return String(
    value ?? ""
  )
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .toLowerCase()
    .replace(
      /[^a-z0-9]+/g,
      " "
    )
    .trim();
}

function numberOrNull(
  value
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number =
    Number(
      value
    );

  return Number.isFinite(
    number
  )
    ? number
    : null;
}

function booleanOrNull(
  value
) {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  if (
    typeof value ===
    "boolean"
  ) {
    return value;
  }

  if (
    value === 1 ||
    value === "1" ||
    value === "true"
  ) {
    return true;
  }

  if (
    value === 0 ||
    value === "0" ||
    value === "false"
  ) {
    return false;
  }

  return null;
}

function uniqueNumbers(
  values
) {
  return [
    ...new Set(
      values
        .map(Number)
        .filter(
          Number.isFinite
        )
    ),
  ];
}

async function readTable(
  table
) {
  const {
    data,
    error,
  } =
    await supabase
      .from(
        table
      )
      .select("*");

  if (error) {
    throw new Error(
      `${table}: ${error.message}`
    );
  }

  return Array.isArray(
    data
  )
    ? data
    : [];
}

// =========================================================
// STATS NORMALIZADAS
// =========================================================

function normalizedStats(
  row
) {
  return {
    minutos:
      numberOrNull(
        row?.minutos
      ),

    rating:
      numberOrNull(
        row?.rating
      ),

    goles:
      numberOrNull(
        row?.goles
      ),

    asistencias:
      numberOrNull(
        row?.asistencias
      ),

    tiros:
      numberOrNull(
        row?.tiros
      ),

    tiros_arco:
      numberOrNull(
        row?.tiros_arco
      ),

    tiros_fuera:
      numberOrNull(
        row?.tiros_fuera
      ),

    tiros_bloqueados:
      numberOrNull(
        row?.tiros_bloqueados
      ),

    grandes_ocasiones_creadas:
      numberOrNull(
        row?.grandes_ocasiones_creadas
      ),

    grandes_ocasiones_falladas:
      numberOrNull(
        row?.grandes_ocasiones_falladas
      ),

    ocasiones_creadas:
      numberOrNull(
        row?.ocasiones_creadas
      ),

    pases_clave:
      numberOrNull(
        row?.pases_clave
      ),

    offsides:
      numberOrNull(
        row?.offsides
      ),

    pases:
      numberOrNull(
        row?.pases
      ),

    pases_correctos:
      numberOrNull(
        row?.pases_correctos
      ),

    precision_pases:
      numberOrNull(
        row?.precision_pases
      ),

    pases_ultimo_tercio:
      numberOrNull(
        row?.pases_ultimo_tercio
      ),

    centros:
      numberOrNull(
        row?.centros
      ),

    centros_correctos:
      numberOrNull(
        row?.centros_correctos
      ),

    toques:
      numberOrNull(
        row?.toques
      ),

    posesion_perdida:
      numberOrNull(
        row?.posesion_perdida
      ),

    desposeido:
      numberOrNull(
        row?.desposeido
      ),

    intentos_regate:
      numberOrNull(
        row?.intentos_regate
      ),

    regates_exitosos:
      numberOrNull(
        row?.regates_exitosos
      ),

    superado_regate:
      numberOrNull(
        row?.superado_regate
      ),

    duelos:
      numberOrNull(
        row?.duelos
      ),

    duelos_ganados:
      numberOrNull(
        row?.duelos_ganados
      ),

    duelos_perdidos:
      numberOrNull(
        row?.duelos_perdidos
      ),

    duelos_aereos:
      numberOrNull(
        row?.duelos_aereos
      ),

    duelos_aereos_ganados:
      numberOrNull(
        row?.duelos_aereos_ganados
      ),

    duelos_aereos_perdidos:
      numberOrNull(
        row?.duelos_aereos_perdidos
      ),

    tackles:
      numberOrNull(
        row?.tackles
      ),

    tackles_ganados:
      numberOrNull(
        row?.tackles_ganados
      ),

    intercepciones:
      numberOrNull(
        row?.intercepciones
      ),

    recuperaciones:
      numberOrNull(
        row?.recuperaciones
      ),

    despejes:
      numberOrNull(
        row?.despejes
      ),

    faltas:
      numberOrNull(
        row?.faltas
      ),

    faltas_recibidas:
      numberOrNull(
        row?.faltas_recibidas
      ),

    amarillas:
      numberOrNull(
        row?.amarillas
      ),

    rojas:
      numberOrNull(
        row?.rojas
      ),

    errores_tiro:
      numberOrNull(
        row?.errores_tiro
      ),

    errores_gol:
      numberOrNull(
        row?.errores_gol
      ),

    atajadas:
      numberOrNull(
        row?.atajadas
      ),

    goles_recibidos:
      numberOrNull(
        row?.goles_recibidos
      ),

    remates_palo:
      numberOrNull(
        row?.remates_palo
      ),

    capitan:
      booleanOrNull(
        row?.capitan
      ),
  };
}

// =========================================================
// RAW STATS PARA PLAYER ENGINE
// =========================================================

function engineRawStats(
  normalized
) {
  const raw = {};

  function add(
    key,
    value
  ) {
    if (
      value !== null &&
      value !== undefined
    ) {
      raw[key] =
        value;
    }
  }

  add(
    "minutes-played",
    normalized.minutos
  );

  add(
    "rating",
    normalized.rating
  );

  add(
    "goals",
    normalized.goles
  );

  add(
    "assists",
    normalized.asistencias
  );

  add(
    "shots-total",
    normalized.tiros
  );

  add(
    "shots-on-target",
    normalized.tiros_arco
  );

  add(
    "shots-off-target",
    normalized.tiros_fuera
  );

  add(
    "shots-blocked",
    normalized.tiros_bloqueados
  );

  add(
    "blocked-shots",
    normalized.tiros_bloqueados
  );

  add(
    "big-chances-created",
    normalized
      .grandes_ocasiones_creadas
  );

  add(
    "big-chances-missed",
    normalized
      .grandes_ocasiones_falladas
  );

  add(
    "chances-created",
    normalized.ocasiones_creadas
  );

  add(
    "key-passes",
    normalized.pases_clave
  );

  add(
    "offsides",
    normalized.offsides
  );

  add(
    "passes",
    normalized.pases
  );

  add(
    "accurate-passes",
    normalized.pases_correctos
  );

  add(
    "accurate-passes-percentage",
    normalized.precision_pases
  );

  add(
    "final-third-passes",
    normalized.pases_ultimo_tercio
  );

  add(
    "total-crosses",
    normalized.centros
  );

  add(
    "accurate-crosses",
    normalized.centros_correctos
  );

  add(
    "touches",
    normalized.toques
  );

  add(
    "possession-lost",
    normalized.posesion_perdida
  );

  add(
    "dispossessed",
    normalized.desposeido
  );

  add(
    "dribble-attempts",
    normalized.intentos_regate
  );

  add(
    "successful-dribbles",
    normalized.regates_exitosos
  );

  add(
    "dribbled-past",
    normalized.superado_regate
  );

  add(
    "total-duels",
    normalized.duelos
  );

  add(
    "duels-won",
    normalized.duelos_ganados
  );

  add(
    "duels-lost",
    normalized.duelos_perdidos
  );

  add(
    "aerials",
    normalized.duelos_aereos
  );

  add(
    "aerials-won",
    normalized
      .duelos_aereos_ganados
  );

  add(
    "aeriels-won",
    normalized
      .duelos_aereos_ganados
  );

  add(
    "aerials-lost",
    normalized
      .duelos_aereos_perdidos
  );

  add(
    "aeriels-lost",
    normalized
      .duelos_aereos_perdidos
  );

  add(
    "tackles",
    normalized.tackles
  );

  add(
    "tackles-won",
    normalized.tackles_ganados
  );

  add(
    "interceptions",
    normalized.intercepciones
  );

  add(
    "ball-recovery",
    normalized.recuperaciones
  );

  add(
    "clearances",
    normalized.despejes
  );

  add(
    "fouls",
    normalized.faltas
  );

  add(
    "fouls-drawn",
    normalized.faltas_recibidas
  );

  add(
    "yellowcards",
    normalized.amarillas
  );

  add(
    "yellow-cards",
    normalized.amarillas
  );

  add(
    "redcards",
    normalized.rojas
  );

  add(
    "red-cards",
    normalized.rojas
  );

  add(
    "error-lead-to-shot",
    normalized.errores_tiro
  );

  add(
    "error-lead-to-goal",
    normalized.errores_gol
  );

  add(
    "saves",
    normalized.atajadas
  );

  add(
    "goalkeeper-goals-conceded",
    normalized.goles_recibidos
  );

  add(
    "hit-woodwork",
    normalized.remates_palo
  );

  add(
    "captain",
    normalized.capitan
  );

  return raw;
}

// =========================================================
// BARCELONA
// =========================================================

function findBarcelona(
  teams
) {
  const exact =
    teams.find(
      team => {
        const name =
          normalizeName(
            team?.nombre ??
            team?.name
          );

        return (
          name ===
            "barcelona" ||
          name ===
            "fc barcelona"
        );
      }
    );

  if (exact) {
    return exact;
  }

  return (
    teams.find(
      team =>
        normalizeName(
          team?.nombre ??
          team?.name
        ).includes(
          "barcelona"
        )
    ) ??
    null
  );
}

// =========================================================
// CONTEXTO DE VENTANA
// =========================================================

async function loadRoleContext({
  role,
  barcaId,
  teams,
}) {
  const {
    data:
      membershipRows,
    error:
      membershipError,
  } =
    await supabase
      .from(
        "analisis_partidos"
      )
      .select("*")
      .eq(
        "rol",
        role
      )
      .order(
        "posicion",
        {
          ascending:
            true,
        }
      )
      .limit(
        MAX_MATCHES
      );

  if (
    membershipError
  ) {
    throw new Error(
      `analisis_partidos ${role}: ${membershipError.message}`
    );
  }

  const membership =
    Array.isArray(
      membershipRows
    )
      ? membershipRows
      : [];

  if (
    membership.length ===
    0
  ) {
    throw new Error(
      `No existe ventana rol=${role}.`
    );
  }

  const matchIds =
    uniqueNumbers(
      membership.map(
        row =>
          row.partido_id
      )
    );

  const {
    data:
      matchRows,
    error:
      matchError,
  } =
    await supabase
      .from(
        "partidos"
      )
      .select("*")
      .in(
        "id",
        matchIds
      );

  if (
    matchError
  ) {
    throw new Error(
      `partidos ${role}: ${matchError.message}`
    );
  }

  const matches =
    matchRows ??
    [];

  const matchById =
    new Map(
      matches.map(
        match => [
          Number(
            match.id
          ),
          match,
        ]
      )
    );

  const orderedMatches =
    membership
      .map(
        row =>
          matchById.get(
            Number(
              row.partido_id
            )
          )
      )
      .filter(Boolean);

  if (
    orderedMatches.length !==
    membership.length
  ) {
    throw new Error(
      `Ventana ${role} incompleta: ${orderedMatches.length}/${membership.length}.`
    );
  }

  let teamId =
    Number(
      barcaId
    );

  if (
    role ===
    "rival"
  ) {
    const counts =
      new Map();

    for (
      const match
      of orderedMatches
    ) {
      const teamIds = [
        Number(
          match.equipo_local_id
        ),

        Number(
          match.equipo_visitante_id
        ),
      ];

      for (
        const id
        of teamIds
      ) {
        if (
          id ===
          Number(
            barcaId
          )
        ) {
          continue;
        }

        counts.set(
          id,
          (
            counts.get(
              id
            ) ??
            0
          ) + 1
        );
      }
    }

    const rival =
      [
        ...counts.entries(),
      ].sort(
        (a, b) =>
          b[1] -
          a[1]
      )[0];

    if (!rival) {
      throw new Error(
        "No pude detectar el rival actual."
      );
    }

    teamId =
      Number(
        rival[0]
      );
  }

  const team =
    teams.find(
      item =>
        Number(
          item.id
        ) ===
        teamId
    );

  if (!team) {
    throw new Error(
      `No existe el equipo ${teamId}.`
    );
  }

  for (
    const match
    of orderedMatches
  ) {
    const containsTeam =
      Number(
        match.equipo_local_id
      ) ===
        teamId ||
      Number(
        match.equipo_visitante_id
      ) ===
        teamId;

    if (
      !containsTeam
    ) {
      throw new Error(
        `El partido ${match.id} no pertenece a ${team.nombre ?? team.name}.`
      );
    }
  }

  return {
    role,
    team,
    teamId,
    matches:
      orderedMatches,
  };
}

// =========================================================
// DATOS DEL EQUIPO
// =========================================================

async function loadTeamData({
  teamId,
  matches,
}) {
  const matchIds =
    uniqueNumbers(
      matches.map(
        match =>
          match.id
      )
    );

  const [
    sourcesResult,
    matchPlayersResult,
    playersResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "jugador_fuentes"
        )
        .select("*")
        .eq(
          "fuente",
          SOURCE
        ),

      supabase
        .from(
          "partido_jugadores"
        )
        .select("*")
        .in(
          "partido_id",
          matchIds
        )
        .eq(
          "equipo_id",
          teamId
        ),

      supabase
        .from(
          "jugadores"
        )
        .select("*"),
    ]);

  if (
    sourcesResult.error
  ) {
    throw new Error(
      `jugador_fuentes: ${sourcesResult.error.message}`
    );
  }

  if (
    matchPlayersResult.error
  ) {
    throw new Error(
      `partido_jugadores: ${matchPlayersResult.error.message}`
    );
  }

  if (
    playersResult.error
  ) {
    throw new Error(
      `jugadores: ${playersResult.error.message}`
    );
  }

  const sources =
    sourcesResult.data ??
    [];

  const allMatchPlayers =
    matchPlayersResult.data ??
    [];

  const players =
    playersResult.data ??
    [];

  const sourceByPlayer =
    new Map(
      sources.map(
        source => [
          Number(
            source.jugador_id
          ),
          source,
        ]
      )
    );

  const matchPlayers =
    allMatchPlayers.filter(
      row =>
        sourceByPlayer.has(
          Number(
            row.jugador_id
          )
        )
    );

  const matchPlayerIds =
    uniqueNumbers(
      matchPlayers.map(
        row =>
          row.id
      )
    );

  let stats =
    [];

  if (
    matchPlayerIds.length >
    0
  ) {
    const {
      data,
      error,
    } =
      await supabase
        .from(
          "estadisticas_jugador_partido"
        )
        .select("*")
        .in(
          "partido_jugador_id",
          matchPlayerIds
        );

    if (error) {
      throw new Error(
        `estadisticas_jugador_partido: ${error.message}`
      );
    }

    stats =
      data ??
      [];
  }

  return {
    sources,
    sourceByPlayer,
    matchPlayers,
    players,
    stats,
  };
}

// =========================================================
// PLAYER RECORDS
// =========================================================

function buildPlayerRecords({
  matches,
  data,
}) {
  const matchById =
    new Map(
      matches.map(
        match => [
          Number(
            match.id
          ),
          match,
        ]
      )
    );

  const playerById =
    new Map(
      data.players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const statsByMatchPlayer =
    new Map(
      data.stats.map(
        stat => [
          Number(
            stat.partido_jugador_id
          ),
          stat,
        ]
      )
    );

  const records =
    [];

  let missingPlayer =
    0;

  let missingStats =
    0;

  for (
    const matchPlayer
    of data.matchPlayers
  ) {
    const match =
      matchById.get(
        Number(
          matchPlayer.partido_id
        )
      );

    const player =
      playerById.get(
        Number(
          matchPlayer.jugador_id
        )
      );

    const source =
      data.sourceByPlayer.get(
        Number(
          matchPlayer.jugador_id
        )
      );

    const statRow =
      statsByMatchPlayer.get(
        Number(
          matchPlayer.id
        )
      );

    if (!match) {
      continue;
    }

    if (!player) {
      missingPlayer +=
        1;

      continue;
    }

    if (!source) {
      continue;
    }

    if (!statRow) {
      missingStats +=
        1;
    }

    const normalized =
      normalizedStats(
        statRow ??
        {}
      );

    const externalId =
      String(
        source.external_id ??
        matchPlayer.jugador_id
      );

    records.push({
      fixtureId:
        String(
          match.id
        ),

      date:
        String(
          match.fecha
        ),

      playerId:
        externalId,

      playerName:
        String(
          player.nombre ??
          player.name ??
          `Jugador ${externalId}`
        ).trim(),

      position:
        matchPlayer.posicion ??
        player.posicion_principal ??
        null,

      minutes:
        normalized.minutos,

      stats:
        normalized,

      rawStats:
        engineRawStats(
          normalized
        ),
    });
  }

  return {
    records,
    missingPlayer,
    missingStats,
  };
}

// =========================================================
// TACTICAL ROLE PROFILES
// =========================================================

function buildTacticalProfiles({
  matches,
  data,
}) {
  const matchIdSet =
    new Set(
      matches.map(
        match =>
          Number(
            match.id
          )
      )
    );

  const dateByMatchId =
    new Map(
      matches.map(
        match => [
          Number(
            match.id
          ),

          String(
            match.fecha
          ),
        ]
      )
    );

  const playerById =
    new Map(
      data.players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const observations =
    [];

  let missingMappings =
    0;

  for (
    const row
    of data.matchPlayers
  ) {
    const matchId =
      Number(
        row.partido_id
      );

    if (
      !matchIdSet.has(
        matchId
      )
    ) {
      continue;
    }

    if (
      row.formation_field ===
        null ||
      row.formation_field ===
        undefined ||
      row.formation_position ===
        null ||
      row.formation_position ===
        undefined
    ) {
      continue;
    }

    const localPlayerId =
      Number(
        row.jugador_id
      );

    const source =
      data.sourceByPlayer.get(
        localPlayerId
      );

    const player =
      playerById.get(
        localPlayerId
      );

    if (
      !source ||
      !player ||
      source.external_id ===
        null ||
      source.external_id ===
        undefined
    ) {
      missingMappings +=
        1;

      continue;
    }

    observations.push({
      fixtureId:
        String(
          matchId
        ),

      date:
        dateByMatchId.get(
          matchId
        ),

      playerId:
        String(
          source.external_id
        ),

      playerName:
        String(
          player.nombre ??
          player.name ??
          source.external_id
        ),

      position:
        row.posicion ??
        null,

      formationField:
        Number(
          row.formation_field
        ),

      formationPosition:
        Number(
          row.formation_position
        ),
    });
  }

  const profiles =
    buildRecentTacticalRoleProfiles(
      observations
    );

  const roleOverrides =
    Object.fromEntries(
      profiles
        .filter(
          profile =>
            profile.role !==
            "unknown"
        )
        .map(
          profile => [
            String(
              profile.player.id
            ),

            profile.role,
          ]
        )
    );

  return {
    observations,
    profiles,
    roleOverrides,
    missingMappings,
  };
}

// =========================================================
// PIPELINE DE EQUIPO
// =========================================================

async function buildTeamPipeline({
  role,
  barcaId,
  teams,
}) {
  const context =
    await loadRoleContext({
      role,
      barcaId,
      teams,
    });

  const teamName =
    String(
      context.team.nombre ??
      context.team.name ??
      `Equipo ${context.teamId}`
    );

  console.log("");

  console.log(
    "----------------------------------------"
  );

  console.log(
    `${role.toUpperCase()} · ${teamName}`
  );

  console.log(
    "----------------------------------------"
  );

  console.log(
    `Equipo ID: ${context.teamId}`
  );

  console.log(
    `Partidos ventana: ${context.matches.length}`
  );

  const data =
    await loadTeamData({
      teamId:
        context.teamId,

      matches:
        context.matches,
    });

  console.log(
    `partido_jugadores: ${data.matchPlayers.length}`
  );

  console.log(
    `estadisticas_jugador_partido: ${data.stats.length}`
  );

  const playerRecords =
    buildPlayerRecords({
      matches:
        context.matches,

      data,
    });

  if (
    playerRecords.records.length ===
    0
  ) {
    throw new Error(
      `No existen records para ${teamName}.`
    );
  }

  const engine =
    analyzePlayerEngine(
      playerRecords.records
    );

  const signals =
    buildPlayersSignals(
      engine.players
    );

  const tactical =
    buildTacticalProfiles({
      matches:
        context.matches,

      data,
    });

  const squad =
    selectTacticalSquad(
      engine.players,
      signals,
      {
        minMinutes20:
          MIN_MINUTES_20,

        requireRecentPresence:
          true,

        roleOverrides:
          tactical.roleOverrides,
      }
    );

  const gridMatches =
    new Set(
      tactical.observations.map(
        item =>
          item.fixtureId
      )
    );

  console.log(
    `Player Engine: ${engine.players.length} jugadores`
  );

  console.log(
    `Player Signals: ${signals.length} jugadores`
  );

  console.log(
    `Partidos con grid: ${gridMatches.size}`
  );

  console.log(
    `Titularidades con grid: ${tactical.observations.length}`
  );

  console.log(
    `Perfiles tácticos: ${tactical.profiles.length}`
  );

  console.log(
    `Role overrides: ${Object.keys(tactical.roleOverrides).length}`
  );

  console.log(
    `Squad elegibles: ${squad.totalEligible}`
  );

  console.log(
    `Squad seleccionados: ${squad.totalSelected}`
  );

  if (
    playerRecords.missingPlayer >
      0 ||
    playerRecords.missingStats >
      0 ||
    tactical.missingMappings >
      0
  ) {
    console.log(
      `⚠️ Faltantes: player=${playerRecords.missingPlayer}, stats=${playerRecords.missingStats}, tactical=${tactical.missingMappings}`
    );
  }

  console.log("");

  console.log(
    "Roles seleccionados:"
  );

  console.table(
    squad.roles
      .filter(
        item =>
          item.selected.length >
          0
      )
      .map(
        item => ({
          rol:
            item.role,

          jugadores:
            item.selected
              .map(
                player =>
                  player.player.name
              )
              .join(", "),
        })
      )
  );

  return {
    id:
      String(
        context.teamId
      ),

    name:
      teamName,

    role,

    context,

    data,

    engine,

    signals,

    tactical,

    squad,

    /*
     * Matchup Engine recibe solo los
     * jugadores seleccionados por Squad Selector.
     */
    matchupPlayers:
      squad.selectedSignals,

    /*
     * Mismo dominio de ID API-Football.
     */
    matchupRoles:
      squad.selectedRoles,
  };
}

// =========================================================
// FORMATOS
// =========================================================

const RELATION_LABELS = {
  left_wide_vs_right_back:
    "Extremo izq. vs lateral der.",

  right_wide_vs_left_back:
    "Extremo der. vs lateral izq.",

  attacker_vs_centre_back:
    "Delantero vs central",

  attacking_midfield_vs_defensive_midfield:
    "Mediapunta vs mediocentro defensivo",

  attacking_midfield_vs_central_midfield:
    "Mediapunta vs mediocampista central",

  central_midfield_vs_defensive_midfield:
    "Mediocampista vs mediocentro defensivo",

  central_midfield_vs_central_midfield:
    "Mediocampista vs mediocampista",
};

function relationLabel(
  relation
) {
  return (
    RELATION_LABELS[
      relation
    ] ??
    relation
  );
}

function qualityWeight(
  status
) {
  if (
    status ===
    "sufficient"
  ) {
    return 0;
  }

  if (
    status ===
    "limited"
  ) {
    return 1;
  }

  return 2;
}

function trendSymbol(
  direction
) {
  if (
    direction ===
    "up"
  ) {
    return "↑";
  }

  if (
    direction ===
    "down"
  ) {
    return "↓";
  }

  if (
    direction ===
    "stable"
  ) {
    return "→";
  }

  return "—";
}

function formatEvidence(
  evidence
) {
  return [
    evidence.signalLabel,
    evidence.last20 ??
      "N/D",
    `5:${evidence.last5 ?? "N/D"}`,
    `10:${evidence.last10 ?? "N/D"}`,
    trendSymbol(
      evidence.trend5Vs20
    ),
    `cob:${evidence.coveragePct ?? "N/D"}%`,
  ].join(" | ");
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
    "TACTICAL MATCHUP ENGINE · SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Fuente individual: ${SOURCE}`
  );

  console.log(
    `Ventana máxima: ${MAX_MATCHES}`
  );

  console.log(
    `Mínimo minutos/20: ${MIN_MINUTES_20}`
  );

  // =======================================================
  // EQUIPOS
  // =======================================================

  const teams =
    await readTable(
      "equipos"
    );

  const barca =
    findBarcelona(
      teams
    );

  if (!barca) {
    throw new Error(
      "No encontré Barcelona en equipos."
    );
  }

  const barcaId =
    Number(
      barca.id
    );

  // =======================================================
  // BARCELONA
  // =======================================================

  const teamA =
    await buildTeamPipeline({
      role:
        "barcelona",

      barcaId,

      teams,
    });

  // =======================================================
  // RIVAL
  // =======================================================

  const teamB =
    await buildTeamPipeline({
      role:
        "rival",

      barcaId,

      teams,
    });

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    `${teamA.name} VS ${teamB.name}`
  );

  console.log(
    "========================================"
  );

  console.log(
    `${teamA.name}: ${teamA.matchupPlayers.length} jugadores seleccionados`
  );

  console.log(
    `${teamB.name}: ${teamB.matchupPlayers.length} jugadores seleccionados`
  );

  // =======================================================
  // MATCHUP ENGINE
  // =======================================================

  const result =
    buildTacticalMatchupEngine(
      {
        id:
          teamA.id,

        name:
          teamA.name,

        players:
          teamA.matchupPlayers,

        roleOverrides:
          teamA.matchupRoles,
      },

      {
        id:
          teamB.id,

        name:
          teamB.name,

        players:
          teamB.matchupPlayers,

        roleOverrides:
          teamB.matchupRoles,
      }
    );

  const matchups =
    [
      ...result.matchups,
    ].sort(
      (a, b) =>
        qualityWeight(
          a.dataQuality.status
        ) -
        qualityWeight(
          b.dataQuality.status
        )
    );

  /*
   * Barça + Getafe tienen roles compatibles.
   * Si esto da 0 hay un problema entre
   * roleOverrides y Matchup Engine.
   */
  if (
    matchups.length ===
    0
  ) {
    throw new Error(
      [
        "Matchup Engine devolvió 0 enfrentamientos.",
        "Revisa que src/lib/tactics/matchup-engine.ts esté usando roleOverrides.",
      ].join(" ")
    );
  }

  const sufficient =
    matchups.filter(
      matchup =>
        matchup
          .dataQuality
          .status ===
        "sufficient"
    );

  const limited =
    matchups.filter(
      matchup =>
        matchup
          .dataQuality
          .status ===
        "limited"
    );

  const unavailable =
    matchups.filter(
      matchup =>
        matchup
          .dataQuality
          .status ===
        "unavailable"
    );

  // =======================================================
  // RESUMEN
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN MATCHUP ENGINE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Motor: ${result.version}`
  );

  console.log(
    `Equipo A: ${teamA.name}`
  );

  console.log(
    `Equipo B: ${teamB.name}`
  );

  console.log(
    `Matchups detectados: ${matchups.length}`
  );

  console.log(
    `Evidencia sufficient: ${sufficient.length}`
  );

  console.log(
    `Evidencia limited: ${limited.length}`
  );

  console.log(
    `Evidencia unavailable: ${unavailable.length}`
  );

  // =======================================================
  // TABLA GENERAL
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "MATCHUPS POSICIONALES"
  );

  console.log(
    "========================================"
  );

  console.table(
    matchups.map(
      matchup => ({
        direccion:
          matchup.direction ===
            "team_a_attacking"
            ? `${teamA.name} ataca`
            : `${teamB.name} ataca`,

        relacion:
          relationLabel(
            matchup.relation
          ),

        atacante:
          matchup.attacker.name,

        rolAtacante:
          matchup.attacker.role,

        defensor:
          matchup.defender.name,

        rolDefensor:
          matchup.defender.role,

        calidad:
          matchup
            .dataQuality
            .status,

        señalesAtaque:
          `${
            matchup
              .dataQuality
              .attacker
              .availableSignals
          }/${
            matchup
              .dataQuality
              .attacker
              .requestedSignals
          }`,

        señalesDefensa:
          `${
            matchup
              .dataQuality
              .defender
              .availableSignals
          }/${
            matchup
              .dataQuality
              .defender
              .requestedSignals
          }`,

        coberturaA:
          matchup
            .dataQuality
            .attacker
            .minimumCoveragePct,

        coberturaD:
          matchup
            .dataQuality
            .defender
            .minimumCoveragePct,
      }))
  );

  // =======================================================
  // EVIDENCIA SUFFICIENT
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "EVIDENCIA · SUFFICIENT"
  );

  console.log(
    "========================================"
  );

  if (
    sufficient.length ===
    0
  ) {
    console.log(
      "No hubo cruces con evidencia completamente sufficient."
    );
  }

  for (
    const matchup
    of sufficient
  ) {
    console.log("");

    console.log(
      "----------------------------------------"
    );

    console.log(
      `${matchup.attacker.name} (${matchup.attacker.role})`
    );

    console.log(
      "VS"
    );

    console.log(
      `${matchup.defender.name} (${matchup.defender.role})`
    );

    console.log(
      `Relación: ${relationLabel(matchup.relation)}`
    );

    console.log(
      `Dirección: ${
        matchup.direction ===
          "team_a_attacking"
          ? `${teamA.name} atacando`
          : `${teamB.name} atacando`
      }`
    );

    console.log("");

    console.log(
      "Evidencia atacante:"
    );

    for (
      const evidence
      of matchup.attackerEvidence
    ) {
      console.log(
        `- ${formatEvidence(evidence)}`
      );
    }

    console.log("");

    console.log(
      "Evidencia defensor:"
    );

    for (
      const evidence
      of matchup.defenderEvidence
    ) {
      console.log(
        `- ${formatEvidence(evidence)}`
      );
    }

    console.log("");

    console.log(
      `Calidad: ${matchup.dataQuality.status}`
    );
  }

  // =======================================================
  // MUESTRA DE LIMITED
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "MUESTRA · EVIDENCIA LIMITED"
  );

  console.log(
    "========================================"
  );

  const limitedSample =
    limited.slice(
      0,
      15
    );

  if (
    limitedSample.length ===
    0
  ) {
    console.log(
      "No hubo matchups limited."
    );
  }

  console.table(
    limitedSample.map(
      matchup => ({
        direccion:
          matchup.direction ===
            "team_a_attacking"
            ? `${teamA.name} ataca`
            : `${teamB.name} ataca`,

        relacion:
          relationLabel(
            matchup.relation
          ),

        atacante:
          matchup.attacker.name,

        defensor:
          matchup.defender.name,

        ataque:
          `${
            matchup
              .dataQuality
              .attacker
              .availableSignals
          }/${
            matchup
              .dataQuality
              .attacker
              .requestedSignals
          }`,

        defensa:
          `${
            matchup
              .dataQuality
              .defender
              .availableSignals
          }/${
            matchup
              .dataQuality
              .defender
              .requestedSignals
          }`,
      }))
  );

  // =======================================================
  // METODOLOGÍA
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "METODOLOGÍA"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Base: ${result.methodology.basis}`
  );

  console.log(
    `Datos espaciales x/y: ${result.methodology.spatialData}`
  );

  console.log(
    `Selecciona ganador: ${result.methodology.winnerSelection}`
  );

  console.log(
    `Scoring: ${result.methodology.scoring}`
  );

  console.log("");

  console.log(
    "Squad Selector: actividad reciente, no rendimiento."
  );

  console.log(
    "Roles: grids recientes cuando existe cobertura."
  );

  console.log(
    "Las tendencias representan cambios estadísticos, no juicios de rendimiento."
  );

  // =======================================================
  // FIN
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    `${teamA.name.toUpperCase()} VS ${teamB.name.toUpperCase()} ✅`
  );

  console.log(
    "========================================"
  );

  console.log("");

  console.log(
    "Flujo:"
  );

  console.log(
    "Supabase → Player Engine → Player Signals → Tactical Roles → Squad Selector → Matchup Engine"
  );

  console.log("");

  console.log(
    "GOAL calls: 0"
  );

  console.log(
    "TheSportsDB calls: 0"
  );

  console.log(
    "API-Football calls: 0"
  );

  console.log(
    "Sportmonks calls: 0"
  );

  console.log(
    "Supabase writes: 0"
  );

  console.log("");

  console.log(
    "No se modificó ningún dato."
  );
} catch (
  error
) {
  console.error("");

  console.error(
    "MATCHUP ENGINE ABORTADO"
  );

  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode =
    1;
}