import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
} from "./lib/goal-api.mjs";

import {
  analyzePlayerEngine,
} from "../src/lib/players/player-engine.ts";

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

function detectKey(
  rows,
  candidates,
  label
) {
  const first =
    rows?.[0];

  if (!first) {
    throw new Error(
      `No hay filas para detectar la columna ${label}.`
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
      `No pude detectar la columna ${label}.`,
      `Columnas disponibles: ${Object.keys(first).join(", ")}`,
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
// RAW STATS COMPATIBLES CON PLAYER ENGINE
// =========================================================

/*
 * El motor usa estas claves para distinguir:
 *
 * 0 real
 * vs
 * métrica no disponible.
 *
 * Aunque los datos ya están normalizados en Supabase,
 * reconstruimos las claves que espera el motor para
 * mantener el mismo comportamiento que tuvo nuestro
 * runner directo de API-Football.
 */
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
// EQUIPO BARCELONA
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
// PARTIDOS BARCELONA
// =========================================================

async function loadBarcelonaMatches(
  barcaId
) {
  /*
   * analisis_partidos ya representa la ventana que
   * mantiene nuestro sync principal:
   *
   * 20 Barça + 20 rival.
   *
   * Usamos esos partido_id para no analizar partidos
   * arbitrarios almacenados antiguamente.
   */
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
      "partido_id en analisis_partidos"
    );

  const membershipIds =
    uniqueNumbers(
      membershipRows.map(
        row =>
          row[
            partidoIdKey
          ]
      )
    );

  if (
    membershipIds.length ===
    0
  ) {
    throw new Error(
      "No encontré partido_id válidos en analisis_partidos."
    );
  }

  const {
    data: matches,
    error: matchesError,
  } =
    await supabase
      .from("partidos")
      .select("*")
      .in(
        "id",
        membershipIds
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

  if (
    matchRows.length ===
    0
  ) {
    throw new Error(
      "No se encontraron los partidos de la ventana."
    );
  }

  const dateKey =
    detectKey(
      matchRows,
      [
        "fecha",
        "match_date",
        "date",
      ],
      "fecha del partido"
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

  if (
    barcaMatches.length ===
    0
  ) {
    throw new Error(
      "No se encontraron partidos del Barcelona dentro de analisis_partidos."
    );
  }

  return {
    matches:
      barcaMatches,

    dateKey,

    homeKey,

    awayKey,
  };
}

// =========================================================
// CARGAR PLAYER RECORDS DESDE SUPABASE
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

  // -------------------------------------------------------
  // FUENTES API-FOOTBALL
  // -------------------------------------------------------

  const {
    data: sourceRows,
    error: sourceError,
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

  if (sourceError) {
    throw new Error(
      `jugador_fuentes: ${sourceError.message}`
    );
  }

  const apiSources =
    Array.isArray(
      sourceRows
    )
      ? sourceRows
      : [];

  if (
    apiSources.length ===
    0
  ) {
    throw new Error(
      "No existen jugadores con fuente api-football."
    );
  }

  const sourceByPlayer =
    new Map(
      apiSources.map(
        row => [
          Number(
            row.jugador_id
          ),
          row,
        ]
      )
    );

  // -------------------------------------------------------
  // PARTIDO_JUGADORES
  // -------------------------------------------------------

  const {
    data:
      matchPlayerRows,
    error:
      matchPlayersError,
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

  if (
    matchPlayersError
  ) {
    throw new Error(
      `partido_jugadores: ${matchPlayersError.message}`
    );
  }

  /*
   * Nos quedamos únicamente con entidades que sabemos
   * que pertenecen a API-Football.
   *
   * Así evitamos mezclar accidentalmente otro proveedor
   * si en el futuro importamos Sportmonks u otra fuente.
   */
  const matchPlayers =
    (
      Array.isArray(
        matchPlayerRows
      )
        ? matchPlayerRows
        : []
    ).filter(
      row =>
        sourceByPlayer.has(
          Number(
            row.jugador_id
          )
        )
    );

  if (
    matchPlayers.length ===
    0
  ) {
    throw new Error(
      "No se encontraron partido_jugadores del Barça provenientes de API-Football."
    );
  }

  // -------------------------------------------------------
  // JUGADORES
  // -------------------------------------------------------

  const playerIds =
    uniqueNumbers(
      matchPlayers.map(
        row =>
          row.jugador_id
      )
    );

  const {
    data: playerRows,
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
      playerRows
    )
      ? playerRows
      : [];

  const playerById =
    new Map(
      players.map(
        row => [
          Number(
            row.id
          ),
          row,
        ]
      )
    );

  // -------------------------------------------------------
  // ESTADISTICAS_JUGADOR_PARTIDO
  // -------------------------------------------------------

  const matchPlayerIds =
    uniqueNumbers(
      matchPlayers.map(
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
      `estadisticas_jugador_partido: ${statsError.message}`
    );
  }

  const stats =
    Array.isArray(
      statsRows
    )
      ? statsRows
      : [];

  const statsByMatchPlayer =
    new Map(
      stats.map(
        row => [
          Number(
            row.partido_jugador_id
          ),
          row,
        ]
      )
    );

  // -------------------------------------------------------
  // MAPA PARTIDOS
  // -------------------------------------------------------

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

  // -------------------------------------------------------
  // PLAYER ENGINE RECORDS
  // -------------------------------------------------------

  const records = [];

  let missingPlayer =
    0;

  let missingStats =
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
        statRow ?? {}
      );

    /*
     * Usamos el ID externo de API-Football como playerId.
     *
     * Así el resultado es comparable con el runner anterior,
     * que también utilizaba item.player.id de API-Football.
     */
    const externalPlayerId =
      source.external_id ??
      matchPlayer.jugador_id;

    const playerName =
      String(
        player.nombre ??
        player.name ??
        `Jugador ${externalPlayerId}`
      ).trim();

    const position =
      matchPlayer.posicion ??
      player.posicion_principal ??
      null;

    records.push({
      /*
       * Para el motor solo necesitamos que cada fixture sea
       * único. El partido_id local es perfecto para eso.
       */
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
          externalPlayerId
        ),

      playerName,

      position,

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

    matchPlayers:
      matchPlayers.length,

    statsRows:
      stats.length,

    uniquePlayers:
      playerIds.length,

    missingPlayer,

    missingStats,
  };
}

// =========================================================
// CONSOLA
// =========================================================

function metricValue(
  metric
) {
  if (
    metric?.value === null ||
    metric?.value === undefined
  ) {
    return "N/D";
  }

  const coverage =
    metric.coveragePct ===
      null ||
    metric.coveragePct ===
      undefined
      ? "N/D"
      : `${metric.coveragePct}%`;

  return `${metric.value} (${coverage})`;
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

  console.log(
    title
  );

  console.log(
    "========================================"
  );

  console.table(
    result.players
      .filter(
        player =>
          player.windows[
            windowName
          ].squadEntries >
          0
      )
      .slice(
        0,
        40
      )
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
                window.metrics
                  .rating
              ),

            "goles/90":
              metricValue(
                window.metrics
                  .goalsPer90
              ),

            "asis/90":
              metricValue(
                window.metrics
                  .assistsPer90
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

function printTrends(
  result
) {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "TENDENCIAS · ÚLTIMOS 5 VS 20"
  );

  console.log(
    "========================================"
  );

  console.table(
    result.players
      .filter(
        player =>
          player.windows
            .last5
            .minutes >
          0
      )
      .slice(
        0,
        30
      )
      .map(
        player => ({
          jugador:
            player.player.name,

          minutos5:
            player.windows
              .last5
              .minutes,

          minutos20:
            player.windows
              .last20
              .minutes,

          rating:
            player.trends
              .last5Vs20
              .rating
              .direction,

          tiros:
            player.trends
              .last5Vs20
              .shotsPer90
              .direction,

          claves:
            player.trends
              .last5Vs20
              .keyPassesPer90
              .direction,

          pase:
            player.trends
              .last5Vs20
              .passAccuracyPct
              .direction,

          duelos:
            player.trends
              .last5Vs20
              .duelWinPct
              .direction,
        })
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
    "BARCELONA · PLAYER ENGINE · SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Fuente individual: ${SOURCE}`
  );

  console.log(
    `Ventana máxima: ${MAX_MATCHES} partidos`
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
      "No encontré Barcelona en la tabla equipos."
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

  console.log(
    `Nombre local: ${barca.nombre ?? barca.name ?? "Barcelona"}`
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

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PARTIDOS"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Partidos Barcelona encontrados: ${matches.length}`
  );

  console.table(
    matches.map(
      (
        match,
        index
      ) => ({
        posicion:
          index + 1,

        partido_id:
          match.id,

        fecha:
          match[
            dateKey
          ],
      })
    )
  );

  if (
    matches.length <
    MAX_MATCHES
  ) {
    console.log(
      `⚠️ Solo hay ${matches.length}/${MAX_MATCHES} partidos disponibles.`
    );
  }

  // =======================================================
  // PLAYER RECORDS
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
    "COBERTURA SUPABASE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Partidos: ${matches.length}`
  );

  console.log(
    `partido_jugadores Barça/API-Football: ${loaded.matchPlayers}`
  );

  console.log(
    `estadisticas_jugador_partido: ${loaded.statsRows}`
  );

  console.log(
    `Jugadores locales únicos: ${loaded.uniquePlayers}`
  );

  console.log(
    `Records para Player Engine: ${loaded.records.length}`
  );

  console.log(
    `Jugadores faltantes: ${loaded.missingPlayer}`
  );

  console.log(
    `Stats faltantes: ${loaded.missingStats}`
  );

  if (
    loaded.records.length ===
    0
  ) {
    throw new Error(
      "No se generaron records para Player Engine."
    );
  }

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const result =
    analyzePlayerEngine(
      loaded.records
    );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RESULTADO PLAYER ENGINE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Motor: ${result.version}`
  );

  console.log(
    `Partidos analizados: ${result.matchesAnalyzed}`
  );

  console.log(
    `Jugadores detectados: ${result.players.length}`
  );

  // =======================================================
  // VENTANAS
  // =======================================================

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

  // =======================================================
  // TENDENCIAS
  // =======================================================

  printTrends(
    result
  );

  // =======================================================
  // FIN
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "PLAYER ENGINE DESDE SUPABASE ✅"
  );

  console.log(
    "========================================"
  );

  console.log("");
  console.log(
    "Flujo ejecutado:"
  );

  console.log(
    "Supabase → Player Engine"
  );

  console.log("");
  console.log(
    "Llamadas GOAL: 0"
  );

  console.log(
    "Llamadas TheSportsDB: 0"
  );

  console.log(
    "Llamadas API-Football: 0"
  );

  console.log("");
  console.log(
    "No se modificó ningún dato."
  );
} catch (error) {
  console.error("");

  console.error(
    "PLAYER ENGINE ABORTADO"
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