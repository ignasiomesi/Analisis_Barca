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
        persistSession: false,
        autoRefreshToken: false,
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
    Number(value);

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

function detectKey(
  rows,
  candidates,
  label
) {
  const first =
    rows?.[0];

  if (!first) {
    throw new Error(
      `No hay filas para detectar ${label}.`
    );
  }

  for (
    const candidate
    of candidates
  ) {
    if (
      Object.prototype.hasOwnProperty.call(
        first,
        candidate
      )
    ) {
      return candidate;
    }
  }

  throw new Error(
    [
      `No pude detectar ${label}.`,
      `Columnas: ${Object.keys(first).join(", ")}`,
    ].join(" ")
  );
}

async function readTable(
  table
) {
  const {
    data,
    error,
  } =
    await supabase
      .from(table)
      .select("*");

  if (error) {
    throw new Error(
      `${table}: ${error.message}`
    );
  }

  return Array.isArray(data)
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
// RAW COMPATIBLE CON PLAYER ENGINE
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
    "total-crosses",
    normalized.centros
  );

  add(
    "accurate-crosses",
    normalized.centros_correctos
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
    "aerials-lost",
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
    "hit-woodwork",
    normalized.remates_palo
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
// PARTIDOS
// =========================================================

async function loadBarcelonaMatches(
  barcaId
) {
  const {
    data: membership,
    error: membershipError,
  } =
    await supabase
      .from(
        "analisis_partidos"
      )
      .select("*")
      .order(
        "posicion",
        {
          ascending: true,
        }
      );

  if (membershipError) {
    throw new Error(
      `analisis_partidos: ${membershipError.message}`
    );
  }

  const membershipRows =
    Array.isArray(
      membership
    )
      ? membership
      : [];

  if (
    membershipRows.length ===
    0
  ) {
    throw new Error(
      "analisis_partidos está vacío."
    );
  }

  const partidoIdKey =
    detectKey(
      membershipRows,
      [
        "partido_id",
        "id_partido",
        "match_id",
      ],
      "partido_id"
    );

  const ids =
    uniqueNumbers(
      membershipRows.map(
        row =>
          row[
            partidoIdKey
          ]
      )
    );

  const {
    data: matches,
    error: matchesError,
  } =
    await supabase
      .from("partidos")
      .select("*")
      .in(
        "id",
        ids
      );

  if (matchesError) {
    throw new Error(
      `partidos: ${matchesError.message}`
    );
  }

  const matchRows =
    Array.isArray(
      matches
    )
      ? matches
      : [];

  const dateKey =
    detectKey(
      matchRows,
      [
        "fecha",
        "match_date",
        "date",
      ],
      "fecha"
    );

  const homeKey =
    detectKey(
      matchRows,
      [
        "equipo_local_id",
        "local_id",
        "home_team_id",
        "home_id",
      ],
      "equipo local"
    );

  const awayKey =
    detectKey(
      matchRows,
      [
        "equipo_visitante_id",
        "visitante_id",
        "away_team_id",
        "away_id",
      ],
      "equipo visitante"
    );

  const barcaMatches =
    matchRows
      .filter(
        match => {
          const homeId =
            Number(
              match[
                homeKey
              ]
            );

          const awayId =
            Number(
              match[
                awayKey
              ]
            );

          return (
            homeId ===
              Number(
                barcaId
              ) ||
            awayId ===
              Number(
                barcaId
              )
          );
        }
      )
      .sort(
        (a, b) =>
          new Date(
            b[dateKey]
          ).getTime() -
          new Date(
            a[dateKey]
          ).getTime()
      )
      .slice(
        0,
        MAX_MATCHES
      );

  return {
    matches:
      barcaMatches,

    dateKey,
  };
}

// =========================================================
// SUPABASE → PLAYER ENGINE RECORDS
// =========================================================

async function loadPlayerRecords({
  barcaId,
  matches,
  dateKey,
}) {
  const matchIds =
    uniqueNumbers(
      matches.map(
        match =>
          match.id
      )
    );

  const {
    data: sourcesData,
    error: sourcesError,
  } =
    await supabase
      .from(
        "jugador_fuentes"
      )
      .select("*")
      .eq(
        "fuente",
        SOURCE
      );

  if (sourcesError) {
    throw new Error(
      `jugador_fuentes: ${sourcesError.message}`
    );
  }

  const sources =
    Array.isArray(
      sourcesData
    )
      ? sourcesData
      : [];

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

  const {
    data: matchPlayersData,
    error: matchPlayersError,
  } =
    await supabase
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
        barcaId
      );

  if (matchPlayersError) {
    throw new Error(
      `partido_jugadores: ${matchPlayersError.message}`
    );
  }

  const matchPlayers =
    (
      Array.isArray(
        matchPlayersData
      )
        ? matchPlayersData
        : []
    ).filter(
      row =>
        sourceByPlayer.has(
          Number(
            row.jugador_id
          )
        )
    );

  const playerIds =
    uniqueNumbers(
      matchPlayers.map(
        row =>
          row.jugador_id
      )
    );

  const {
    data: playersData,
    error: playersError,
  } =
    await supabase
      .from("jugadores")
      .select("*")
      .in(
        "id",
        playerIds
      );

  if (playersError) {
    throw new Error(
      `jugadores: ${playersError.message}`
    );
  }

  const players =
    Array.isArray(
      playersData
    )
      ? playersData
      : [];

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

  const matchPlayerIds =
    uniqueNumbers(
      matchPlayers.map(
        row =>
          row.id
      )
    );

  const {
    data: statsData,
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
      `estadisticas_jugador_partido: ${statsError.message}`
    );
  }

  const statsRows =
    Array.isArray(
      statsData
    )
      ? statsData
      : [];

  const statsByMatchPlayer =
    new Map(
      statsRows.map(
        row => [
          Number(
            row.partido_jugador_id
          ),
          row,
        ]
      )
    );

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

  const records = [];

  let missingStats =
    0;

  let missingPlayers =
    0;

  for (
    const matchPlayer
    of matchPlayers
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
      missingPlayers +=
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

    const stats =
      normalizedStats(
        statRow ?? {}
      );

    const externalId =
      source.external_id ??
      matchPlayer.jugador_id;

    records.push({
      fixtureId:
        String(
          match.id
        ),

      date:
        String(
          match[
            dateKey
          ]
        ),

      playerId:
        String(
          externalId
        ),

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
        stats.minutos,

      stats,

      rawStats:
        engineRawStats(
          stats
        ),
    });
  }

  return {
    records,

    matchPlayers:
      matchPlayers.length,

    statsRows:
      statsRows.length,

    playerCount:
      playerIds.length,

    missingStats,

    missingPlayers,
  };
}

// =========================================================
// FORMATOS
// =========================================================

function formatValue(
  metric
) {
  if (
    !metric ||
    metric.value === null ||
    metric.value === undefined
  ) {
    return "N/D";
  }

  return String(
    metric.value
  );
}

function formatTrend(
  trend
) {
  if (
    !trend ||
    trend.direction ===
      "unavailable"
  ) {
    return "N/D";
  }

  if (
    trend.direction ===
    "up"
  ) {
    return "↑";
  }

  if (
    trend.direction ===
    "down"
  ) {
    return "↓";
  }

  return "→";
}

function confidenceText(
  signal
) {
  if (
    signal.status ===
      "unavailable" ||
    signal.status ===
      "not_applicable"
  ) {
    return "N/D";
  }

  const quality =
    signal.confidence
      .sampleQuality;

  const coverage =
    signal.confidence
      .minimumCoveragePct;

  return `${quality} / ${
    coverage ?? "?"
  }%`;
}

function signalByKey(
  signalsResult,
  key
) {
  return (
    signalsResult?.signals.find(
      signal =>
        signal.key === key
    ) ??
    null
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
    "BARCELONA · PLAYER SIGNALS · SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Fuente: ${SOURCE}`
  );

  console.log(
    `Ventana máxima: ${MAX_MATCHES}`
  );

  // =======================================================
  // EQUIPO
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

  console.log("");
  console.log(
    `Barcelona local ID: ${barcaId}`
  );

  // =======================================================
  // PARTIDOS
  // =======================================================

  const {
    matches,
    dateKey,
  } =
    await loadBarcelonaMatches(
      barcaId
    );

  if (
    matches.length ===
    0
  ) {
    throw new Error(
      "No existen partidos del Barça en analisis_partidos."
    );
  }

  console.log(
    `Partidos encontrados: ${matches.length}`
  );

  // =======================================================
  // RECORDS
  // =======================================================

  const loaded =
    await loadPlayerRecords({
      barcaId,

      matches,

      dateKey,
    });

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
    `partido_jugadores: ${loaded.matchPlayers}`
  );

  console.log(
    `estadisticas_jugador_partido: ${loaded.statsRows}`
  );

  console.log(
    `Jugadores únicos: ${loaded.playerCount}`
  );

  console.log(
    `Records Player Engine: ${loaded.records.length}`
  );

  console.log(
    `Jugadores faltantes: ${loaded.missingPlayers}`
  );

  console.log(
    `Stats faltantes: ${loaded.missingStats}`
  );

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const playerEngine =
    analyzePlayerEngine(
      loaded.records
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
    `Versión: ${playerEngine.version}`
  );

  console.log(
    `Partidos analizados: ${playerEngine.matchesAnalyzed}`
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
    `Versión: ${
      playersSignals[0]
        ?.version ??
      "N/D"
    }`
  );

  console.log(
    `Perfiles generados: ${playersSignals.length}`
  );

  // =======================================================
  // RESUMEN
  // =======================================================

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
      .slice(
        0,
        30
      )
      .map(
        player => {
          const result =
            playersSignals.find(
              item =>
                item.player.id ===
                player.player.id
            );

          const shooting =
            signalByKey(
              result,
              "shooting_threat"
            );

          const creation =
            signalByKey(
              result,
              "creation"
            );

          const progression =
            signalByKey(
              result,
              "ball_progression"
            );

          const possession =
            signalByKey(
              result,
              "possession_security"
            );

          const dribbling =
            signalByKey(
              result,
              "dribbling"
            );

          const duels =
            signalByKey(
              result,
              "duel_strength"
            );

          const defensive =
            signalByKey(
              result,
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

            tiro:
              shooting?.status ??
              "N/D",

            tiros20:
              shooting?.primary
                ? formatValue(
                    shooting.primary
                      .last20
                  )
                : "N/A",

            tiro5vs20:
              shooting?.primary
                ? formatTrend(
                    shooting.primary
                      .trend5Vs20
                  )
                : "N/A",

            creacion:
              creation?.status ??
              "N/D",

            claves20:
              creation?.primary
                ? formatValue(
                    creation.primary
                      .last20
                  )
                : "N/A",

            progresion:
              progression?.status ??
              "N/D",

            posesion:
              possession?.status ??
              "N/D",

            regate:
              dribbling?.status ??
              "N/D",

            duelos:
              duels?.status ??
              "N/D",

            defensa:
              defensive?.status ??
              "N/D",
          };
        }
      )
  );

  // =======================================================
  // PERFILES TÁCTICOS
  // =======================================================

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PERFILES TÁCTICOS · MUESTRA >= 450 MIN"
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

        return (
          player &&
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
      `Minutos 20: ${
        enginePlayer
          ?.windows
          .last20
          .minutes ??
        0
      }`
    );

    console.log(
      `Muestra: ${
        enginePlayer
          ?.windows
          .last20
          .sampleQuality ??
        "N/D"
      }`
    );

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

      console.log("");
      console.log(
        `[${signal.label}]`
      );

      console.log(
        `Estado: ${signal.status}`
      );

      console.log(
        `Confianza: ${confidenceText(
          signal
        )}`
      );

      const primary =
        signal.primary;

      if (!primary) {
        continue;
      }

      console.log(
        `Principal: ${primary.label}`
      );

      console.log(
        `5: ${formatValue(
          primary.last5
        )}`
      );

      console.log(
        `10: ${formatValue(
          primary.last10
        )}`
      );

      console.log(
        `20: ${formatValue(
          primary.last20
        )}`
      );

      console.log(
        `Tendencia 5 vs 20: ${formatTrend(
          primary.trend5Vs20
        )} ${primary.trend5Vs20.direction}`
      );
    }
  }

  // =======================================================
  // ESTADO DE SEÑALES
  // =======================================================

  let available =
    0;

  let partial =
    0;

  let unavailable =
    0;

  let notApplicable =
    0;

  for (
    const player
    of playersSignals
  ) {
    for (
      const signal
      of player.signals
    ) {
      if (
        signal.status ===
        "available"
      ) {
        available += 1;
      } else if (
        signal.status ===
        "partial"
      ) {
        partial += 1;
      } else if (
        signal.status ===
        "unavailable"
      ) {
        unavailable += 1;
      } else if (
        signal.status ===
        "not_applicable"
      ) {
        notApplicable += 1;
      }
    }
  }

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "COBERTURA DE SEÑALES"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Available: ${available}`
  );

  console.log(
    `Partial: ${partial}`
  );

  console.log(
    `Unavailable: ${unavailable}`
  );

  console.log(
    `Not applicable: ${notApplicable}`
  );

  // =======================================================
  // FIN
  // =======================================================

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PLAYER SIGNALS DESDE SUPABASE ✅"
  );

  console.log(
    "========================================"
  );

  console.log("");
  console.log(
    "Flujo:"
  );

  console.log(
    "Supabase → Player Engine → Player Signals"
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

  console.log("");
  console.log(
    "No se modificó ningún dato."
  );

} catch (error) {
  console.error("");

  console.error(
    "PLAYER SIGNALS ABORTADO"
  );

  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode = 1;
}