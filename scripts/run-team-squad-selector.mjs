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
// ARGUMENTOS
// =========================================================

function getArg(
  name
) {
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

const requestedRole =
  getArg("role") ??
  "barcelona";

if (
  requestedRole !==
    "barcelona" &&
  requestedRole !==
    "rival"
) {
  throw new Error(
    "--role debe ser barcelona o rival"
  );
}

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

  if (
    !Number.isFinite(
      number
    )
  ) {
    return null;
  }

  return number;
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
      raw[
        key
      ] =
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
    normalized.grandes_ocasiones_creadas
  );

  add(
    "big-chances-missed",
    normalized.grandes_ocasiones_falladas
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
    normalized.duelos_aereos_ganados
  );

  add(
    "aeriels-won",
    normalized.duelos_aereos_ganados
  );

  add(
    "aerials-lost",
    normalized.duelos_aereos_perdidos
  );

  add(
    "aeriels-lost",
    normalized.duelos_aereos_perdidos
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
// VENTANA + EQUIPO OBJETIVO
// =========================================================

async function loadRoleContext({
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
        requestedRole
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
      `analisis_partidos: ${membershipError.message}`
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
      `No existe ventana rol=${requestedRole}.`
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
      matchesError,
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
    matchesError
  ) {
    throw new Error(
      `partidos: ${matchesError.message}`
    );
  }

  const matches =
    Array.isArray(
      matchRows
    )
      ? matchRows
      : [];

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

  /*
   * Respetamos exactamente el orden de
   * analisis_partidos.
   */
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
      `Faltan partidos de la ventana: ${orderedMatches.length}/${membership.length}.`
    );
  }

  let teamId =
    Number(
      barcaId
    );

  /*
   * Para rival buscamos el equipo que
   * aparece repetidamente en toda la
   * ventana, ignorando Barcelona.
   */
  if (
    requestedRole ===
    "rival"
  ) {
    const counts =
      new Map();

    for (
      const match
      of orderedMatches
    ) {
      const ids = [
        Number(
          match.equipo_local_id
        ),

        Number(
          match.equipo_visitante_id
        ),
      ];

      for (
        const id
        of ids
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

    const rivalEntry =
      [
        ...counts.entries(),
      ].sort(
        (a, b) =>
          b[1] -
          a[1]
      )[0];

    if (!rivalEntry) {
      throw new Error(
        "No pude detectar el rival."
      );
    }

    teamId =
      Number(
        rivalEntry[0]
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
      `No existe equipo ${teamId}.`
    );
  }

  /*
   * Todos los partidos de la ventana
   * deben pertenecer al equipo detectado.
   */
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

    if (!containsTeam) {
      throw new Error(
        `El partido ${match.id} no pertenece a ${team.nombre ?? team.name ?? teamId}.`
      );
    }
  }

  return {
    team,
    teamId,
    matches:
      orderedMatches,
  };
}

// =========================================================
// CARGAR DATA DEL EQUIPO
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

  /*
   * Solo usamos jugadores cuya identidad
   * está vinculada explícitamente a
   * API-Football.
   */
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

  let stats = [];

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
// PLAYER ENGINE RECORDS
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

  const records = [];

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

    /*
     * Mantenemos el dominio de identidad
     * de API-Football.
     *
     * Player Engine
     * Player Signals
     * Tactical Role
     * Squad Selector
     * Matchup Engine
     *
     * usan el mismo ID.
     */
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

    /*
     * Solo observaciones donde realmente
     * tenemos grid de titular.
     */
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
      !player
    ) {
      missingMappings +=
        1;

      continue;
    }

    const externalId =
      source.external_id;

    if (
      externalId ===
        null ||
      externalId ===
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
          externalId
        ),

      playerName:
        String(
          player.nombre ??
          player.name ??
          externalId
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

  /*
   * No pasamos "unknown" como override.
   * Si no tenemos un rol táctico útil,
   * Squad Selector puede utilizar su
   * clasificación genérica.
   */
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
// PRINT
// =========================================================

function roleLabel(
  role
) {
  const labels = {
    goalkeeper:
      "PORTEROS",

    right_back:
      "LATERALES DERECHOS",

    left_back:
      "LATERALES IZQUIERDOS",

    centre_back:
      "CENTRALES",

    defensive_midfield:
      "MEDIOCENTROS DEFENSIVOS",

    central_midfield:
      "MEDIOCAMPISTAS CENTRALES",

    attacking_midfield:
      "MEDIAPUNTAS",

    right_wide:
      "BANDA DERECHA",

    left_wide:
      "BANDA IZQUIERDA",

    attacker:
      "DELANTEROS",

    unknown:
      "SIN CLASIFICAR",
  };

  return (
    labels[
      role
    ] ??
    role
  );
}

function printSelectedSquad(
  squad
) {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "PLANTEL TÁCTICO SELECCIONADO"
  );

  console.log(
    "========================================"
  );

  for (
    const role
    of squad.roles
  ) {
    if (
      role.selected.length ===
      0
    ) {
      continue;
    }

    console.log("");

    console.log(
      `--- ${roleLabel(role.role)} ---`
    );

    console.table(
      role.selected.map(
        candidate => ({
          jugador:
            candidate.player.name,

          rol:
            candidate.player.role,

          posicionOriginal:
            candidate.player.position ??
            "N/D",

          min5:
            candidate.activity
              .last5
              .minutes,

          apar5:
            candidate.activity
              .last5
              .appearances,

          convocatorias5:
            candidate.activity
              .last5
              .squadEntries,

          min10:
            candidate.activity
              .last10
              .minutes,

          min20:
            candidate.activity
              .last20
              .minutes,

          muestra20:
            candidate.activity
              .last20
              .sampleQuality,
        })
      )
    );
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
    "SQUAD SELECTOR · SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Rol solicitado: ${requestedRole}`
  );

  console.log(
    `Fuente individual: ${SOURCE}`
  );

  console.log(
    `Ventana: ${MAX_MATCHES} partidos`
  );

  console.log(
    `Mínimo minutos/20: ${MIN_MINUTES_20}`
  );

  console.log(
    "Presencia últimos 5: requerida"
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
  // CONTEXTO DEL ROL
  // =======================================================

  const context =
    await loadRoleContext({
      barcaId,
      teams,
    });

  const targetTeam =
    context.team;

  const targetTeamId =
    context.teamId;

  const targetTeamName =
    String(
      targetTeam.nombre ??
      targetTeam.name ??
      `Equipo ${targetTeamId}`
    );

  const matches =
    context.matches;

  console.log("");

  console.log(
    `Equipo objetivo: ${targetTeamName}`
  );

  console.log(
    `Equipo local ID: ${targetTeamId}`
  );

  console.log(
    `Partidos ventana: ${matches.length}`
  );

  console.table(
    matches.map(
      (
        match,
        index
      ) => ({
        posicion:
          index + 1,

        partido:
          match.id,

        fecha:
          match.fecha,
      })
    )
  );

  if (
    matches.length !==
    MAX_MATCHES
  ) {
    console.log(
      `⚠️ Ventana incompleta: ${matches.length}/${MAX_MATCHES}`
    );
  }

  // =======================================================
  // SUPABASE
  // =======================================================

  const data =
    await loadTeamData({
      teamId:
        targetTeamId,

      matches,
    });

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "COBERTURA SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `partido_jugadores ${targetTeamName}/API-Football: ${data.matchPlayers.length}`
  );

  console.log(
    `estadisticas_jugador_partido: ${data.stats.length}`
  );

  // =======================================================
  // PLAYER ENGINE RECORDS
  // =======================================================

  const playerRecords =
    buildPlayerRecords({
      matches,
      data,
    });

  if (
    playerRecords.records.length ===
    0
  ) {
    throw new Error(
      "No se generaron records para Player Engine."
    );
  }

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const playerEngine =
    analyzePlayerEngine(
      playerRecords.records
    );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "PLAYER ENGINE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Motor: ${playerEngine.version}`
  );

  console.log(
    `Partidos analizados: ${playerEngine.matchesAnalyzed}`
  );

  console.log(
    `Records: ${playerRecords.records.length}`
  );

  console.log(
    `Jugadores detectados: ${playerEngine.players.length}`
  );

  console.log(
    `Jugadores faltantes: ${playerRecords.missingPlayer}`
  );

  console.log(
    `Stats faltantes: ${playerRecords.missingStats}`
  );

  // =======================================================
  // PLAYER SIGNALS
  // =======================================================

  const signals =
    buildPlayersSignals(
      playerEngine.players
    );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "PLAYER SIGNALS"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Jugadores con signals: ${signals.length}`
  );

  console.log(
    `Motor: ${signals[0]?.version ?? "N/D"}`
  );

  // =======================================================
  // ROLES TÁCTICOS
  // =======================================================

  const tactical =
    buildTacticalProfiles({
      matches,
      data,
    });

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "TACTICAL ROLES"
  );

  console.log(
    "========================================"
  );

  const tacticalMatchIds =
    new Set(
      tactical.observations.map(
        observation =>
          observation.fixtureId
      )
    );

  console.log(
    `Partidos con grid: ${tacticalMatchIds.size}`
  );

  console.log(
    `Titularidades con grid: ${tactical.observations.length}`
  );

  console.log(
    `Jugadores con perfil: ${tactical.profiles.length}`
  );

  console.log(
    `Mappings faltantes: ${tactical.missingMappings}`
  );

  console.log(
    `Role overrides: ${Object.keys(tactical.roleOverrides).length}`
  );

  const unknownProfiles =
    tactical.profiles.filter(
      profile =>
        profile.role ===
        "unknown"
    );

  console.log(
    `Roles unknown: ${unknownProfiles.length}`
  );

  console.table(
    tactical.profiles.map(
      profile => ({
        id:
          profile.player.id,

        jugador:
          profile.player.name,

        rolReciente:
          profile.role,

        titularidades:
          profile.classifiedStarts,

        observaciones:
          profile.totalStarterObservations,
      })
    )
  );

  // =======================================================
  // SQUAD SELECTOR
  // =======================================================

  const squad =
    selectTacticalSquad(
      playerEngine.players,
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

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "SQUAD SELECTOR"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Motor: ${squad.version}`
  );

  console.log(
    `Jugadores Player Engine: ${squad.totalPlayersInput}`
  );

  console.log(
    `Jugadores elegibles: ${squad.totalEligible}`
  );

  console.log(
    `Jugadores seleccionados: ${squad.totalSelected}`
  );

  // =======================================================
  // RESUMEN POR ROL
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN POR ROL"
  );

  console.log(
    "========================================"
  );

  console.table(
    squad.roles.map(
      role => ({
        rol:
          role.role,

        limite:
          role.limit,

        candidatos:
          role.candidates,

        seleccionados:
          role.selected.length,

        jugadores:
          role.selected
            .map(
              candidate =>
                candidate.player.name
            )
            .join(", ") ||
          "-",
      })
    )
  );

  // =======================================================
  // JUGADORES SELECCIONADOS
  // =======================================================

  printSelectedSquad(
    squad
  );

  // =======================================================
  // ROLES FINALES PARA MATCHUP ENGINE
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "ROLES QUE IRÁN AL MATCHUP ENGINE"
  );

  console.log(
    "========================================"
  );

  const selectedById =
    new Map(
      squad.selectedSignals.map(
        item => [
          String(
            item.player.id
          ),

          item.player.name,
        ]
      )
    );

  console.table(
    Object.entries(
      squad.selectedRoles
    ).map(
      ([
        playerId,
        role,
      ]) => ({
        playerId,

        jugador:
          selectedById.get(
            String(
              playerId
            )
          ) ??
          "N/D",

        rol:
          role,
      })
    )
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
    `Predice XI: ${squad.methodology.startingXiPrediction}`
  );

  console.log(
    `Scoring rendimiento: ${squad.methodology.performanceScoring}`
  );

  console.log("");

  console.log(
    "El orden dentro de cada rol usa actividad reciente, no rendimiento."
  );

  console.log(
    "Los roles tácticos provienen de grids recientes cuando existe cobertura."
  );

  // =======================================================
  // FIN
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    `${targetTeamName.toUpperCase()} SQUAD SELECTOR EJECUTADO ✅`
  );

  console.log(
    "========================================"
  );

  console.log("");

  console.log(
    "Flujo ejecutado:"
  );

  console.log(
    "Supabase → Player Engine → Player Signals → Tactical Roles → Squad Selector"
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
    "SQUAD SELECTOR ABORTADO"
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