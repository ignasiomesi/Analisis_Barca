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
    "Falta SUPABASE_URL."
  );
}

if (!SUPABASE_SECRET_KEY) {
  throw new Error(
    "Falta SUPABASE_SECRET_KEY."
  );
}

const supabase =
  createClient(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

const SOURCE =
  "api-football";

const MAX_MATCHES =
  20;

// =========================================================
// HELPERS
// =========================================================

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

  const parsed =
    Number(value);

  return Number.isFinite(
    parsed
  )
    ? parsed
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
    "redcards",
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
// MAIN
// =========================================================

try {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RIVAL · PLAYER ENGINE + SIGNALS"
  );

  console.log(
    "========================================"
  );

  // =======================================================
  // VENTANA RIVAL
  // =======================================================

  const {
    data: membership,
    error: membershipError,
  } =
    await supabase
      .from(
        "analisis_partidos"
      )
      .select("*")
      .eq(
        "rol",
        "rival"
      )
      .order(
        "posicion",
        {
          ascending: true,
        }
      )
      .limit(
        MAX_MATCHES
      );

  if (membershipError) {
    throw new Error(
      membershipError.message
    );
  }

  if (
    !membership ||
    membership.length === 0
  ) {
    throw new Error(
      "No existe ventana rival."
    );
  }

  const matchIds =
    uniqueNumbers(
      membership.map(
        row =>
          row.partido_id
      )
    );

  // =======================================================
  // PARTIDOS + EQUIPOS
  // =======================================================

  const [
    matchesResult,
    teamsResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "partidos"
        )
        .select("*")
        .in(
          "id",
          matchIds
        ),

      supabase
        .from(
          "equipos"
        )
        .select("*"),
    ]);

  if (
    matchesResult.error
  ) {
    throw new Error(
      matchesResult.error.message
    );
  }

  if (
    teamsResult.error
  ) {
    throw new Error(
      teamsResult.error.message
    );
  }

  const matches =
    matchesResult.data ??
    [];

  const teams =
    teamsResult.data ??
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

  // =======================================================
  // DETECTAR BARCELONA
  // =======================================================

  const barca =
    teams.find(
      team =>
        String(
          team.nombre ??
          ""
        )
          .toLowerCase()
          .includes(
            "barcelona"
          )
    );

  if (!barca) {
    throw new Error(
      "No encontré Barcelona."
    );
  }

  const barcaId =
    Number(
      barca.id
    );

  // =======================================================
  // DETECTAR RIVAL COMÚN
  // =======================================================

  const teamCounts =
    new Map();

  for (
    const match
    of orderedMatches
  ) {
    for (
      const teamId
      of [
        Number(
          match.equipo_local_id
        ),
        Number(
          match.equipo_visitante_id
        ),
      ]
    ) {
      if (
        teamId ===
        barcaId
      ) {
        continue;
      }

      teamCounts.set(
        teamId,
        (
          teamCounts.get(
            teamId
          ) ?? 0
        ) + 1
      );
    }
  }

  const rivalEntry =
    [
      ...teamCounts.entries(),
    ].sort(
      (a, b) =>
        b[1] - a[1]
    )[0];

  if (!rivalEntry) {
    throw new Error(
      "No pude detectar el rival."
    );
  }

  const rivalId =
    Number(
      rivalEntry[0]
    );

  const rival =
    teams.find(
      team =>
        Number(
          team.id
        ) ===
        rivalId
    );

  console.log(
    `Rival: ${rival?.nombre ?? "N/D"}`
  );

  console.log(
    `Rival ID: ${rivalId}`
  );

  console.log(
    `Partidos ventana: ${orderedMatches.length}`
  );

  // =======================================================
  // DATA JUGADORES
  // =======================================================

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
          rivalId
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
      sourcesResult.error.message
    );
  }

  if (
    matchPlayersResult.error
  ) {
    throw new Error(
      matchPlayersResult.error.message
    );
  }

  if (
    playersResult.error
  ) {
    throw new Error(
      playersResult.error.message
    );
  }

  const sources =
    sourcesResult.data ??
    [];

  const matchPlayers =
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

  const playerById =
    new Map(
      players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const relevantMatchPlayers =
    matchPlayers.filter(
      row =>
        sourceByPlayer.has(
          Number(
            row.jugador_id
          )
        )
    );

  const matchPlayerIds =
    uniqueNumbers(
      relevantMatchPlayers.map(
        row =>
          row.id
      )
    );

  const {
    data: statsRows,
    error: statsError,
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

  if (statsError) {
    throw new Error(
      statsError.message
    );
  }

  const stats =
    statsRows ??
    [];

  const statsByMatchPlayer =
    new Map(
      stats.map(
        stat => [
          Number(
            stat.partido_jugador_id
          ),
          stat,
        ]
      )
    );

  // =======================================================
  // RECORDS PLAYER ENGINE
  // =======================================================

  const records =
    [];

  let missingStats =
    0;

  let missingPlayers =
    0;

  for (
    const matchPlayer
    of relevantMatchPlayers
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
      sourceByPlayer.get(
        Number(
          matchPlayer.jugador_id
        )
      );

    if (!match) {
      continue;
    }

    if (!player) {
      missingPlayers +=
        1;

      continue;
    }

    if (!source) {
      continue;
    }

    const statRow =
      statsByMatchPlayer.get(
        Number(
          matchPlayer.id
        )
      );

    if (!statRow) {
      missingStats +=
        1;
    }

    const normalized =
      normalizedStats(
        statRow ??
        {}
      );

    const externalPlayerId =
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
        externalPlayerId,

      playerName:
        String(
          player.nombre ??
          `Jugador ${externalPlayerId}`
        ),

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

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "COBERTURA"
  );

  console.log(
    "========================================"
  );

  console.log(
    `partido_jugadores: ${relevantMatchPlayers.length}`
  );

  console.log(
    `Stats: ${stats.length}`
  );

  console.log(
    `Records Player Engine: ${records.length}`
  );

  console.log(
    `Jugadores faltantes: ${missingPlayers}`
  );

  console.log(
    `Stats faltantes: ${missingStats}`
  );

  if (
    records.length === 0
  ) {
    throw new Error(
      "No existen records para Player Engine."
    );
  }

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const playerEngine =
    analyzePlayerEngine(
      records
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
    `Jugadores: ${playerEngine.players.length}`
  );

  // =======================================================
  // SIGNALS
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
  // RESUMEN 5/10/20
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN RIVAL"
  );

  console.log(
    "========================================"
  );

  console.table(
    playerEngine.players
      .filter(
        player =>
          player.windows
            .last20
            .squadEntries >
          0
      )
      .map(
        player => ({
          jugador:
            player.player.name,

          posicion:
            player.player.position ??
            "N/D",

          apar5:
            player.windows
              .last5
              .appearances,

          min5:
            player.windows
              .last5
              .minutes,

          apar10:
            player.windows
              .last10
              .appearances,

          min10:
            player.windows
              .last10
              .minutes,

          apar20:
            player.windows
              .last20
              .appearances,

          min20:
            player.windows
              .last20
              .minutes,

          muestra:
            player.windows
              .last20
              .sampleQuality,

          rating20:
            player.windows
              .last20
              .metrics
              .rating
              .value ??
            "N/D",
        })
      )
  );

  // =======================================================
  // SIGNAL COUNTS
  // =======================================================

  const signalStatus = {
    available: 0,
    partial: 0,
    unavailable: 0,
    not_applicable: 0,
  };

  for (
    const player
    of signals
  ) {
    for (
      const signal
      of player.signals
    ) {
      if (
        Object.hasOwn(
          signalStatus,
          signal.status
        )
      ) {
        signalStatus[
          signal.status
        ] += 1;
      }
    }
  }

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "SIGNALS · COBERTURA"
  );

  console.log(
    "========================================"
  );

  console.table(
    Object.entries(
      signalStatus
    ).map(
      ([
        status,
        cantidad,
      ]) => ({
        status,
        cantidad,
      })
    )
  );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RIVAL PLAYER ENGINE + SIGNALS ✅"
  );

  console.log(
    "========================================"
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
} catch (
  error
) {
  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode =
    1;
}