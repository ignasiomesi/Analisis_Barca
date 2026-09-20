import {
  loadEnv,
} from "./lib/goal-api.mjs";

import {
  normalizeApiFootballPlayerStats,
} from "./lib/api-football-player-normalizer.mjs";

import {
  analyzePlayerEngine,
} from "../src/lib/players/player-engine.ts";

loadEnv();

// =========================================================
// ENV
// =========================================================

const GOAL_KEY =
  process.env.GOAL_API_KEY;

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

if (!GOAL_KEY) {
  throw new Error(
    "Falta GOAL_API_KEY en .env.local"
  );
}

if (!API_FOOTBALL_KEY) {
  throw new Error(
    "Falta API_FOOTBALL_KEY en .env.local"
  );
}

// =========================================================
// CONFIG
// =========================================================

const GOAL_BASE =
  "https://api.goal-api.com/v1";

const API_FOOTBALL_BASE =
  "https://v3.football.api-sports.io";

const THESPORTSDB_BASE =
  "https://www.thesportsdb.com/api/v1/json/123";

const BARCA_GOAL_ID =
  "cmr7m55u15efyrx06ndeg0510";

/*
 * De momento usamos 5 porque ya
 * comprobamos cobertura 5/5.
 *
 * Más adelante lo subimos a 10/20.
 */
const MAX_MATCHES = 5;

// =========================================================
// HELPERS
// =========================================================

function sleep(ms) {
  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
}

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

function teamNameVariants(
  name
) {
  const aliases = {
    "Racing Santander": [
      "Racing Santander",
      "Racing de Santander",
    ],

    Barcelona: [
      "Barcelona",
      "FC Barcelona",
    ],
  };

  return (
    aliases[name] ?? [
      name,
    ]
  );
}

function sportsDbNameVariants(
  home,
  away
) {
  const homeVariants =
    teamNameVariants(
      home
    );

  const awayVariants =
    teamNameVariants(
      away
    );

  const variants = [];

  for (
    const homeName of
    homeVariants
  ) {
    for (
      const awayName of
      awayVariants
    ) {
      variants.push(
        `${homeName}_vs_${awayName}`
          .replace(
            /\s+/g,
            "_"
          )
      );
    }
  }

  return [
    ...new Set(
      variants
    ),
  ];
}

function eventMatchesFixture(
  event,
  fixture
) {
  if (!event) {
    return false;
  }

  if (
    event.dateEvent &&
    event.dateEvent !==
      fixture.matchDate
  ) {
    return false;
  }

  const eventName =
    normalizeName(
      event.strEvent
    );

  const homeVariants =
    teamNameVariants(
      fixture.homeTeamName
    ).map(
      normalizeName
    );

  const awayVariants =
    teamNameVariants(
      fixture.awayTeamName
    ).map(
      normalizeName
    );

  const homeFound =
    homeVariants.some(
      value =>
        eventName.includes(
          value
        )
    );

  const awayFound =
    awayVariants.some(
      value =>
        eventName.includes(
          value
        )
    );

  return (
    homeFound &&
    awayFound
  );
}

// =========================================================
// REQUESTS
// =========================================================

async function goalGet(
  path
) {
  const response =
    await fetch(
      `${GOAL_BASE}${path}`,
      {
        headers: {
          Authorization:
            `Bearer ${GOAL_KEY}`,
        },
      }
    );

  const body =
    await response.json();

  if (!response.ok) {
    throw new Error(
      `GOAL HTTP ${response.status}`
    );
  }

  return body;
}

async function sportsDbGet(
  path
) {
  const response =
    await fetch(
      `${THESPORTSDB_BASE}/${path}`
    );

  if (!response.ok) {
    return null;
  }

  return response.json();
}

async function apiFootballGet(
  path
) {
  const response =
    await fetch(
      `${API_FOOTBALL_BASE}${path}`,
      {
        headers: {
          "x-apisports-key":
            API_FOOTBALL_KEY,
        },
      }
    );

  const body =
    await response.json();

  if (!response.ok) {
    throw new Error(
      `API-Football HTTP ${response.status}`
    );
  }

  if (
    body?.errors &&
    Object.keys(
      body.errors
    ).length > 0
  ) {
    throw new Error(
      `API-Football: ${JSON.stringify(
        body.errors
      )}`
    );
  }

  return body;
}

// =========================================================
// GOAL → ÚLTIMOS PARTIDOS
// =========================================================

async function loadGoalFixtures() {
  const payload =
    await goalGet(
      `/teams/${BARCA_GOAL_ID}/results?limit=${MAX_MATCHES}`
    );

  const fixtures =
    Array.isArray(
      payload?.data
    )
      ? payload.data
      : [];

  return fixtures
    .filter(
      fixture =>
        fixture.matchStatus ===
        "FINISHED"
    )
    .slice(
      0,
      MAX_MATCHES
    );
}

// =========================================================
// GOAL → THESPORTSDB → API-FOOTBALL ID
// =========================================================

async function resolveApiFootballFixtureId(
  fixture
) {
  const searchNames =
    sportsDbNameVariants(
      fixture.homeTeamName,
      fixture.awayTeamName
    );

  let events = [];

  for (
    const searchName of
    searchNames
  ) {
    const payload =
      await sportsDbGet(
        `searchevents.php?e=${encodeURIComponent(
          searchName
        )}&d=${fixture.matchDate}`
      );

    if (
      Array.isArray(
        payload?.event
      )
    ) {
      events =
        payload.event;
    } else if (
      Array.isArray(
        payload?.events
      )
    ) {
      events =
        payload.events;
    } else {
      events = [];
    }

    if (
      events.length > 0
    ) {
      break;
    }

    await sleep(
      2200
    );
  }

  const event =
    events.find(
      item =>
        eventMatchesFixture(
          item,
          fixture
        )
    ) ??
    events[0] ??
    null;

  if (!event) {
    return null;
  }

  await sleep(
    2200
  );

  const stats =
    await sportsDbGet(
      `lookupeventstats.php?id=${event.idEvent}`
    );

  const rows =
    Array.isArray(
      stats?.eventstats
    )
      ? stats.eventstats
      : [];

  const apiFootballId =
    rows.find(
      row =>
        row.idApiFootball
    )?.idApiFootball ??
    null;

  if (!apiFootballId) {
    return null;
  }

  return {
    tsdbEventId:
      String(
        event.idEvent
      ),

    apiFootballId:
      String(
        apiFootballId
      ),
  };
}

// =========================================================
// POSITION
// =========================================================

function positionLabel(
  position
) {
  switch (
    String(
      position ?? ""
    ).toUpperCase()
  ) {
    case "G":
      return "Goalkeeper";

    case "D":
      return "Defender";

    case "M":
      return "Midfielder";

    case "F":
      return "Attacker";

    default:
      return null;
  }
}

// =========================================================
// RAW STATS PARA PLAYER ENGINE
// =========================================================

/*
 * El Player Engine utiliza rawStats
 * para distinguir:
 *
 * 0 real
 * vs
 * estadística no disponible.
 *
 * Por eso transformamos las métricas
 * disponibles de API-Football a las
 * claves equivalentes que ya conocía
 * el motor con Sportmonks.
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
    "key-passes",
    normalized.pases_clave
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
    "tackles",
    normalized.tackles
  );

  add(
    "interceptions",
    normalized.intercepciones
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
// API-FOOTBALL → RECORDS
// =========================================================

function fixturePlayersToRecords({
  fixture,
  apiFootballId,
  teams,
}) {
  /*
   * Buscamos específicamente el equipo
   * Barcelona dentro de la respuesta.
   */
  const barca =
    teams.find(
      teamData =>
        normalizeName(
          teamData
            ?.team
            ?.name
        ).includes(
          "barcelona"
        )
    );

  if (!barca) {
    return [];
  }

  const players =
    Array.isArray(
      barca.players
    )
      ? barca.players
      : [];

  return players
    .filter(
      item =>
        item?.player?.id !==
          null &&
        item?.player?.id !==
          undefined
    )
    .map(
      item => {
        const rawStat =
          item.statistics?.[0] ??
          {};

        const stats =
          normalizeApiFootballPlayerStats(
            rawStat
          );

        const rawStats =
          engineRawStats(
            stats
          );

        return {
          fixtureId:
            String(
              apiFootballId
            ),

          date:
            fixture.matchDate,

          playerId:
            String(
              item.player.id
            ),

          playerName:
            String(
              item.player.name ??
              `Jugador ${item.player.id}`
            ).trim(),

          position:
            positionLabel(
              rawStat
                ?.games
                ?.position
            ),

          minutes:
            stats.minutos,

          stats,

          rawStats,
        };
      }
    );
}

// =========================================================
// CARGAR PARTIDO COMPLETO
// =========================================================

async function loadPlayerFixture(
  fixture
) {
  console.log("");
  console.log(
    "----------------------------------------"
  );

  console.log(
    `${fixture.matchDate} · ${fixture.homeTeamName} vs ${fixture.awayTeamName}`
  );

  const resolved =
    await resolveApiFootballFixtureId(
      fixture
    );

  if (!resolved) {
    console.log(
      "⚠️ No pudimos resolver idApiFootball."
    );

    return null;
  }

  console.log(
    `API-Football fixture: ${resolved.apiFootballId}`
  );

  const payload =
    await apiFootballGet(
      `/fixtures/players?fixture=${resolved.apiFootballId}`
    );

  const teams =
    Array.isArray(
      payload?.response
    )
      ? payload.response
      : [];

  const records =
    fixturePlayersToRecords({
      fixture,

      apiFootballId:
        resolved.apiFootballId,

      teams,
    });

  const appearances =
    records.filter(
      record =>
        Number(
          record.minutes ??
          0
        ) > 0
    ).length;

  console.log(
    `Barcelona: ${records.length} jugadores · ${appearances} con minutos`
  );

  return {
    fixture,
    apiFootballId:
      resolved.apiFootballId,

    records,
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
          ].squadEntries >
          0
      )
      .slice(
        0,
        30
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
    "BARCELONA · PLAYER ENGINE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Ventana solicitada: ${MAX_MATCHES} partidos`
  );

  const goalFixtures =
    await loadGoalFixtures();

  console.log(
    `Partidos GOAL: ${goalFixtures.length}`
  );

  if (
    goalFixtures.length ===
    0
  ) {
    throw new Error(
      "GOAL no devolvió partidos terminados."
    );
  }

  const loadedFixtures = [];

  for (
    const fixture of
    goalFixtures
  ) {
    const loaded =
      await loadPlayerFixture(
        fixture
      );

    if (loaded) {
      loadedFixtures.push(
        loaded
      );
    }

    await sleep(
      2200
    );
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
    `Partidos solicitados: ${goalFixtures.length}`
  );

  console.log(
    `Partidos con player stats: ${loadedFixtures.length}`
  );

  if (
    loadedFixtures.length ===
    0
  ) {
    throw new Error(
      "No se obtuvo ningún partido con estadísticas individuales."
    );
  }

  const records =
    loadedFixtures.flatMap(
      item =>
        item.records
    );

  console.log(
    `Observaciones jugador/partido: ${records.length}`
  );

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const result =
    analyzePlayerEngine(
      records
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

  printWindow(
    result,
    "last5",
    "ÚLTIMOS 5"
  );

  /*
   * Con 5 partidos todavía last10/last20
   * mostrarán la misma muestra disponible.
   * Eso es esperado.
   */
  printWindow(
    result,
    "last10",
    "ÚLTIMOS 10 · DATOS DISPONIBLES"
  );

  printWindow(
    result,
    "last20",
    "ÚLTIMOS 20 · DATOS DISPONIBLES"
  );

  // =======================================================
  // TENDENCIAS
  // =======================================================

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "TENDENCIAS"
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
        20
      )
      .map(
        player => ({
          jugador:
            player.player.name,

          minutos5:
            player.windows
              .last5
              .minutes,

          tiros5:
            player.windows
              .last5
              .metrics
              .shotsPer90
              .value,

          claves5:
            player.windows
              .last5
              .metrics
              .keyPassesPer90
              .value,

          pase:
            player.windows
              .last5
              .metrics
              .passAccuracyPct
              .value,

          duelos:
            player.windows
              .last5
              .metrics
              .duelWinPct
              .value,
        })
      )
  );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "BARCELONA PLAYER ENGINE EJECUTADO ✅"
  );

  console.log(
    "========================================"
  );

  console.log(
    "Datos reales:"
  );

  console.log(
    "GOAL → TheSportsDB → API-Football → Player Engine"
  );

  console.log("");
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