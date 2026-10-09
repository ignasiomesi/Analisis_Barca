import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
  canonical,
} from "./lib/goal-api.mjs";

import {
  normalizeApiFootballPlayerStats,
  countAvailablePlayerStats,
} from "./lib/api-football-player-normalizer.mjs";

loadEnv();

// =========================================================
// CONFIG
// =========================================================

const SOURCE =
  "api-football";

const API_FOOTBALL_BASE =
  "https://v3.football.api-sports.io";

const THESPORTSDB_BASE =
  "https://www.thesportsdb.com/api/v1/json/123";

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

if (!API_FOOTBALL_KEY) {
  throw new Error(
    "Falta API_FOOTBALL_KEY en .env.local"
  );
}

if (
  !process.env.SUPABASE_URL
) {
  throw new Error(
    "Falta SUPABASE_URL en .env.local"
  );
}

if (
  !process.env.SUPABASE_SECRET_KEY
) {
  throw new Error(
    "Falta SUPABASE_SECRET_KEY en .env.local"
  );
}

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(name) {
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

const writeMode =
  process.argv.includes(
    "--write"
  );

const force =
  process.argv.includes(
    "--force"
  );

const testPending =
  process.argv.includes(
    "--test-pending"
  );

const testQuota =
  process.argv.includes(
    "--test-quota"
  );

if (
  testPending &&
  testQuota
) {
  throw new Error(
    "Utiliza --test-pending o --test-quota, no ambos a la vez."
  );
}

if (
  (
    testPending ||
    testQuota
  ) &&
  writeMode
) {
  throw new Error(
    "--test-pending y --test-quota solo pueden utilizarse en DRY RUN."
  );
}

let pendingTestInjected =
  false;

let quotaTestInjected =
  false;

const requestedRole =
  getArg("role") ??
  "barcelona";

const rawLimit =
  Number(
    getArg("limit") ??
    "5"
  );

if (
  !Number.isInteger(
    rawLimit
  ) ||
  rawLimit < 1 ||
  rawLimit > 20
) {
  throw new Error(
    "--limit debe estar entre 1 y 20"
  );
}

const LIMIT =
  rawLimit;

const validRoles =
  new Set([
    "barcelona",
    "rival",
    "all",
  ]);

if (
  !validRoles.has(
    requestedRole
  )
) {
  throw new Error(
    "--role debe ser barcelona, rival o all"
  );
}

// =========================================================
// CONTADORES
// =========================================================

let tsdbCalls = 0;

let apiFootballCalls = 0;

let cachedMatches = 0;

// =========================================================
// ESTADO DE CUOTA API-FOOTBALL
// =========================================================

let apiFootballQuotaExhausted =
  false;

let apiFootballQuotaReason =
  null;

/*
 * /fixtures?date=... puede devolver muchos partidos.
 * Si varios partidos no resueltos comparten fecha, reutilizamos
 * la misma respuesta y no gastamos otra llamada API-Football.
 */
const apiFootballFixturesByDateCache =
  new Map();

// =========================================================
// SUPABASE
// =========================================================

const db =
  createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },

      global: {
        fetch: (
          url,
          init
        ) =>
          fetch(
            url,
            {
              ...init,

              signal:
                AbortSignal.timeout(
                  30000
                ),
            }
          ),
      },
    }
  );

// =========================================================
// LECTURA GENÉRICA DE TABLAS
// =========================================================

async function rows(
  table,
  orderColumn = "id"
) {
  const result = [];

  for (
    let offset = 0;
    ;
    offset += 1000
  ) {
    const {
      data,
      error,
    } =
      await db
        .from(table)
        .select("*")
        .order(
          orderColumn,
          {
            ascending: true,
          }
        )
        .range(
          offset,
          offset + 999
        );

    if (error) {
      throw new Error(
        `No se pudo leer ${table}: ${error.message}`
      );
    }

    result.push(
      ...(data ?? [])
    );

    if (
      !data ||
      data.length < 1000
    ) {
      break;
    }
  }

  return result;
}

// =========================================================
// ANALISIS_PARTIDOS
// =========================================================

async function loadAnalysisMembership() {
  const {
    data,
    error,
  } =
    await db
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

  if (error) {
    throw new Error(
      `No se pudo leer analisis_partidos: ${error.message}`
    );
  }

  return data ?? [];
}

// =========================================================
// HELPERS
// =========================================================

class HistoricalPlanAccessError extends Error {
  constructor(message) {
    super(message);
    this.name = "HistoricalPlanAccessError";
  }
}

function isCompletedHistoricalMatch(match) {
  const finished = new Set([
    "FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN",
  ]);
  return finished.has(String(match.match?.estado ?? "").toUpperCase()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(match.date) &&
    match.date < new Date().toISOString().slice(0, 10);
}

class MatchPendingError extends Error {
  constructor(
    message,
    code = "match_pending"
  ) {
    super(message);

    this.name =
      "MatchPendingError";

    this.code =
      code;
  }
}

function quotaErrorDetected({
  response,
  body,
}) {
  if (
    response.status ===
    429
  ) {
    return true;
  }

  const errorText =
    JSON.stringify(
      body?.errors ??
      {}
    ).toLowerCase();

  if (
    errorText.includes(
      "quota"
    ) ||
    errorText.includes(
      "rate limit"
    ) ||
    errorText.includes(
      "too many request"
    ) ||
    errorText.includes(
      "daily limit"
    ) ||
    errorText.includes(
      "request limit"
    ) ||
    errorText.includes(
      "requests limit"
    )
  ) {
    return true;
  }

  if (
    errorText.includes(
      "request"
    ) &&
    (
      errorText.includes(
        "maximum"
      ) ||
      errorText.includes(
        "exceeded"
      ) ||
      errorText.includes(
        "reached"
      )
    )
  ) {
    return true;
  }

  return false;
}

function markApiFootballQuotaExhausted(
  reason
) {
  apiFootballQuotaExhausted =
    true;

  apiFootballQuotaReason =
    reason ??
    "Cuota de API-Football agotada.";
}

function buildQuotaPendingReason() {
  return (
    apiFootballQuotaReason ??
    "Cuota de API-Football agotada. El partido podrá reintentarse en una ejecución futura."
  );
}

function sleep(ms) {
  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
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

function normalizeText(
  value
) {
  return canonical(
    String(
      value ?? ""
    )
  );
}

// =========================================================
// VARIANTES DE NOMBRES DE EQUIPOS
// =========================================================

function teamNameVariants(
  name
) {
  const normalized =
    normalizeText(
      name
    );

  if (
    normalized.includes(
      "barcelona"
    )
  ) {
    return [
      "Barcelona",
      "FC Barcelona",
    ];
  }

  if (
    normalized.includes(
      "racing"
    ) &&
    normalized.includes(
      "santander"
    )
  ) {
    return [
      "Racing Santander",
      "Racing de Santander",
    ];
  }

  if (
    normalized.includes(
      "deportivo"
    ) &&
    normalized.includes(
      "coruna"
    )
  ) {
    return [
      "Deportivo La Coruna",
      "Deportivo de La Coruna",
      "Deportivo de La Coruña",
      "RC Deportivo",
    ];
  }

  return [
    name,
  ];
}

function searchNameVariants(
  home,
  away
) {
  const homeNames =
    teamNameVariants(
      home
    );

  const awayNames =
    teamNameVariants(
      away
    );

  const result = [];

  for (
    const homeName
    of homeNames
  ) {
    for (
      const awayName
      of awayNames
    ) {
      result.push(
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
      result
    ),
  ];
}

function eventMatches(
  event,
  match
) {
  if (!event) {
    return false;
  }

  if (
    event.dateEvent &&
    event.dateEvent !==
      match.date
  ) {
    return false;
  }

  const eventName =
    normalizeText(
      event.strEvent
    );

  const homeNames =
    teamNameVariants(
      match.homeName
    ).map(
      normalizeText
    );

  const awayNames =
    teamNameVariants(
      match.awayName
    ).map(
      normalizeText
    );

  return (
    homeNames.some(
      name =>
        eventName.includes(
          name
        )
    ) &&
    awayNames.some(
      name =>
        eventName.includes(
          name
        )
    )
  );
}

function teamNamesEquivalent(
  left,
  right
) {
  const leftNames =
    teamNameVariants(
      left
    ).map(
      normalizeText
    );

  const rightNames =
    teamNameVariants(
      right
    ).map(
      normalizeText
    );

  return leftNames.some(
    value =>
      rightNames.includes(
        value
      )
  );
}

function positionLabel(
  value
) {
  switch (
    String(
      value ?? ""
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
// FIXTURE OVERRIDES
// =========================================================

function fixtureOverrideKey({
  date,
  homeName,
  awayName,
}) {
  return [
    date,
    normalizeText(
      homeName
    ),
    normalizeText(
      awayName
    ),
  ].join("|");
}

const API_FOOTBALL_FIXTURE_OVERRIDES =
  new Map([
    [
      [
        "2026-09-13",
        normalizeText(
          "Getafe"
        ),
        normalizeText(
          "Deportivo de La Coruña"
        ),
      ].join("|"),
      "1570375",
    ],

    [
      [
        "2026-08-27",
        normalizeText(
          "Partizan"
        ),
        normalizeText(
          "Getafe"
        ),
      ].join("|"),
      "1623425",
    ],

    [
      [
        "2026-08-23",
        normalizeText(
          "Getafe"
        ),
        normalizeText(
          "Racing de Santander"
        ),
      ].join("|"),
      "1570348",
    ],

    [
      [
        "2026-08-20",
        normalizeText(
          "Getafe"
        ),
        normalizeText(
          "Partizan"
        ),
      ].join("|"),
      "1623391",
    ],

    [
      [
        "2026-08-15",
        normalizeText(
          "Alavés"
        ),
        normalizeText(
          "Getafe"
        ),
      ].join("|"),
      "1570333",
    ],

    [
      [
        "2026-05-10",
        normalizeText(
          "Real Oviedo"
        ),
        normalizeText(
          "Getafe"
        ),
      ].join("|"),
      "1391167",
    ],

    [
      [
        "2026-04-05",
        normalizeText(
          "Getafe"
        ),
        normalizeText(
          "Athletic Club"
        ),
      ].join("|"),
      "1391112",
    ],
  ]);

// =========================================================
// REQUESTS
// =========================================================

async function sportsDbGet(
  path
) {
  tsdbCalls += 1;

  const response =
    await fetch(
      `${THESPORTSDB_BASE}/${path}`,
      {
        signal:
          AbortSignal.timeout(
            30000
          ),
      }
    );

  if (!response.ok) {
    return null;
  }

  return response.json();
}

async function apiFootballGet(
  path
) {
  if (
    apiFootballQuotaExhausted
  ) {
    throw new MatchPendingError(
      buildQuotaPendingReason(),
      "api_quota_exhausted"
    );
  }

  apiFootballCalls += 1;

  const response =
    await fetch(
      `${API_FOOTBALL_BASE}${path}`,
      {
        headers: {
          "x-apisports-key":
            API_FOOTBALL_KEY,
        },

        signal:
          AbortSignal.timeout(
            30000
          ),
      }
    );

  let body;

  try {
    body =
      await response.json();
  } catch {
    body =
      null;
  }

  const remaining =
    response.headers.get(
      "x-ratelimit-requests-remaining"
    );

  if (
    quotaErrorDetected({
      response,
      body,
    })
  ) {
    const reason =
      [
        "API-Football no tiene solicitudes disponibles.",
        `HTTP ${response.status}.`,
        remaining !== null
          ? `Requests restantes: ${remaining}.`
          : "",
        "El partido quedará pendiente y podrá reintentarse en una ejecución futura.",
      ]
        .filter(Boolean)
        .join(" ");

    markApiFootballQuotaExhausted(
      reason
    );

    throw new MatchPendingError(
      reason,
      "api_quota_exhausted"
    );
  }

  if (!response.ok) {
    throw new Error(
      `API-Football HTTP ${response.status}`
    );
  }

  if (!body || !Array.isArray(body.response) ||
      !body.errors || typeof body.errors !== "object") {
    throw new Error("API-Football: respuesta con formato inválido");
  }

  if (
    body?.errors &&
    Object.keys(
      body.errors
    ).length > 0
  ) {
    const errors = body.errors;
    if (
      !Array.isArray(errors) &&
      Object.keys(errors).length === 1 &&
      typeof errors.plan === "string" &&
      /^Free plans do not have access to this date, try from \d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\.?$/i.test(errors.plan.trim())
    ) {
      throw new HistoricalPlanAccessError(errors.plan);
    }

    throw new Error(
      `API-Football: ${JSON.stringify(
        body.errors
      )}`
    );
  }

  if (
    remaining !==
      null &&
    Number.isFinite(
      Number(
        remaining
      )
    ) &&
    Number(
      remaining
    ) <=
      0
  ) {
    markApiFootballQuotaExhausted(
      "API-Football informó 0 solicitudes restantes. Los siguientes partidos no cacheados quedarán pendientes hasta una ejecución futura."
    );
  }

  return {
    body,

    remaining,
  };
}

// =========================================================
// ESTADO SUPABASE
// =========================================================

async function loadState() {
  const [
    membership,
    matches,
    teams,
    playerSources,
    matchPlayers,
    playerStats,
  ] =
    await Promise.all([
      loadAnalysisMembership(),

      rows(
        "partidos"
      ),

      rows(
        "equipos"
      ),

      rows(
        "jugador_fuentes"
      ),

      rows(
        "partido_jugadores"
      ),

      rows(
        "estadisticas_jugador_partido"
      ),
    ]);

  return {
    membership,
    matches,
    teams,
    playerSources,
    matchPlayers,
    playerStats,
  };
}

// =========================================================
// VENTANA SELECCIONADA
// =========================================================

function selectedMembership(
  state
) {
  const roles =
    requestedRole ===
    "all"
      ? [
          "barcelona",
          "rival",
        ]
      : [
          requestedRole,
        ];

  const selected = [];

  for (
    const role of roles
  ) {
    const roleRows =
      state.membership
        .filter(
          row =>
            row.rol ===
            role
        )
        .sort(
          (a, b) =>
            Number(
              a.posicion
            ) -
            Number(
              b.posicion
            )
        )
        .slice(
          0,
          LIMIT
        );

    selected.push(
      ...roleRows
    );
  }

  return [
    ...new Map(
      selected.map(
        row => [
          row.partido_id,
          row,
        ]
      )
    ).values(),
  ];
}

// =========================================================
// CONTEXTO LOCAL DEL PARTIDO
// =========================================================

function localMatchContext(
  state,
  membershipRow
) {
  const match =
    state.matches.find(
      item =>
        Number(
          item.id
        ) ===
        Number(
          membershipRow.partido_id
        )
    );

  if (!match) {
    throw new Error(
      `No existe partido local ${membershipRow.partido_id}`
    );
  }

  const homeTeam =
    state.teams.find(
      team =>
        Number(
          team.id
        ) ===
        Number(
          match.equipo_local_id
        )
    );

  const awayTeam =
    state.teams.find(
      team =>
        Number(
          team.id
        ) ===
        Number(
          match.equipo_visitante_id
        )
    );

  if (
    !homeTeam ||
    !awayTeam
  ) {
    throw new Error(
      `Equipos incompletos para partido ${match.id}`
    );
  }

  const parsedDate =
    new Date(
      match.fecha
    );

  if (
    Number.isNaN(
      parsedDate.getTime()
    )
  ) {
    throw new Error(
      `Fecha inválida en partido ${match.id}: ${match.fecha}`
    );
  }

  const date =
    parsedDate
      .toISOString()
      .slice(
        0,
        10
      );

  return {
    membership:
      membershipRow,

    match,

    partidoId:
      Number(
        match.id
      ),

    date,

    homeId:
      Number(
        homeTeam.id
      ),

    homeName:
      homeTeam.nombre,

    awayId:
      Number(
        awayTeam.id
      ),

    awayName:
      awayTeam.nombre,
  };
}

// =========================================================
// CACHÉ
// =========================================================

function cacheStatus(
  state,
  match
) {
  const apiFootballPlayerIds =
    new Set(
      state.playerSources
        .filter(
          source =>
            source.fuente ===
            SOURCE
        )
        .map(
          source =>
            Number(
              source.jugador_id
            )
        )
    );

  const statsIds =
    new Set(
      state.playerStats.map(
        stat =>
          Number(
            stat.partido_jugador_id
          )
      )
    );

  const relevant =
    state.matchPlayers.filter(
      row =>
        Number(
          row.partido_id
        ) ===
          Number(
            match.partidoId
          ) &&
        apiFootballPlayerIds.has(
          Number(
            row.jugador_id
          )
        ) &&
        statsIds.has(
          Number(
            row.id
          )
        )
    );

  const homeCount =
    relevant.filter(
      row =>
        Number(
          row.equipo_id
        ) ===
        Number(
          match.homeId
        )
    ).length;

  const awayCount =
    relevant.filter(
      row =>
        Number(
          row.equipo_id
        ) ===
        Number(
          match.awayId
        )
    ).length;

  const complete =
    homeCount >= 11 &&
    awayCount >= 11;

  return {
    complete,

    homeCount,

    awayCount,

    total:
      relevant.length,
  };
}

// =========================================================
// THESPORTSDB → API-FOOTBALL ID
// =========================================================

async function resolveApiFootballId(
  match
) {
  const override =
    API_FOOTBALL_FIXTURE_OVERRIDES.get(
      fixtureOverrideKey(
        match
      )
    );

  if (override) {
    console.log(
      `✅ Fixture API-Football conocido: ${override}`
    );

    return {
      tsdbEventId:
        null,

      apiFootballId:
        override,

      tsdbName:
        null,

      resolution:
        "override",
    };
  }

  const searchNames =
    searchNameVariants(
      match.homeName,
      match.awayName
    );

  let event =
    null;

  for (
    const searchName
    of searchNames
  ) {
    const payload =
      await sportsDbGet(
        `searchevents.php?e=${encodeURIComponent(
          searchName
        )}&d=${match.date}`
      );

    let events = [];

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
    }

    event =
      events.find(
        item =>
          eventMatches(
            item,
            match
          )
      ) ??
      null;

    if (event) {
      break;
    }

    await sleep(
      2200
    );
  }

  if (!event) {
    console.log(
      "TheSportsDB búsqueda por nombre sin resultado."
    );

    console.log(
      "Probando eventos del día..."
    );

    const dayPayload =
      await sportsDbGet(
        `eventsday.php?d=${match.date}&s=Soccer`
      );

    const dayEvents =
      Array.isArray(
        dayPayload?.events
      )
        ? dayPayload.events
        : Array.isArray(
            dayPayload?.event
          )
          ? dayPayload.event
          : [];

    event =
      dayEvents.find(
        item =>
          eventMatches(
            item,
            match
          )
      ) ??
      null;
  }

  if (event) {
    await sleep(
      2200
    );

    const stats =
      await sportsDbGet(
        `lookupeventstats.php?id=${event.idEvent}`
      );

    const statRows =
      Array.isArray(
        stats?.eventstats
      )
        ? stats.eventstats
        : [];

    const apiFootballId =
      statRows.find(
        row =>
          row.idApiFootball
      )?.idApiFootball ??
      null;

    if (apiFootballId) {
      return {
        tsdbEventId:
          String(
            event.idEvent
          ),

        apiFootballId:
          String(
            apiFootballId
          ),

        tsdbName:
          event.strEvent ??
          null,

        resolution:
          "thesportsdb",
      };
    }

    console.log(
      "TheSportsDB encontró el partido pero no entregó idApiFootball."
    );
  }

  let dayFixtures =
    apiFootballFixturesByDateCache.get(
      match.date
    );

  if (!dayFixtures) {
    console.log(
      "Probando fallback API-Football por fecha..."
    );

    const {
      body,
      remaining,
    } =
      await apiFootballGet(
        `/fixtures?date=${encodeURIComponent(
          match.date
        )}`
      );

    dayFixtures =
      Array.isArray(
        body?.response
      )
        ? body.response
        : [];

    apiFootballFixturesByDateCache.set(
      match.date,
      dayFixtures
    );

    console.log(
      `API-Football devolvió ${dayFixtures.length} fixtures para ${match.date}.`
    );

    console.log(
      `Requests API-Football restantes: ${remaining ?? "N/D"}`
    );
  } else {
    console.log(
      `♻️ CACHE API-Football fecha ${match.date}: ${dayFixtures.length} fixtures`
    );
  }

  const fixtureCandidates =
    dayFixtures.filter(
      item =>
        teamNamesEquivalent(
          item?.teams?.home?.name,
          match.homeName
        ) &&
        teamNamesEquivalent(
          item?.teams?.away?.name,
          match.awayName
        )
    );

  if (
    fixtureCandidates.length ===
    1
  ) {
    const apiFootballId =
      fixtureCandidates[0]
        ?.fixture
        ?.id;

    if (
      apiFootballId !== null &&
      apiFootballId !== undefined
    ) {
      console.log(
        `✅ Fixture resuelto por API-Football/date: ${apiFootballId}`
      );

      return {
        tsdbEventId:
          event?.idEvent
            ? String(
                event.idEvent
              )
            : null,

        apiFootballId:
          String(
            apiFootballId
          ),

        tsdbName:
          event?.strEvent ??
          null,

        resolution:
          "api-football-date",
      };
    }
  }

  if (
    fixtureCandidates.length >
    1
  ) {
    throw new MatchPendingError(
      [
        "API-Football devolvió más de un fixture compatible.",
        `${match.date} ${match.homeName} vs ${match.awayName}.`,
        `IDs: ${fixtureCandidates
          .map(
            item =>
              item?.fixture?.id ??
              "N/D"
          )
          .join(", ")}.`,
      ].join(" "),
      "ambiguous_fixture"
    );
  }

  throw new MatchPendingError(
    [
      "No se pudo resolver el fixture.",
      `${match.date} ${match.homeName} vs ${match.awayName}.`,
      "No hubo override, TheSportsDB no entregó idApiFootball",
      "y API-Football/date no encontró una coincidencia exacta.",
    ].join(" "),
    "fixture_not_found"
  );
}

// =========================================================
// MAPEO DE EQUIPOS
// =========================================================

function mapResponseTeams(
  responseTeams,
  match
) {
  if (
    responseTeams.length !==
    2
  ) {
    throw new MatchPendingError(
      `API-Football devolvió ${responseTeams.length} equipos para partido ${match.partidoId}`,
      "incomplete_player_response"
    );
  }

  const mapped =
    responseTeams.map(
      teamData => {
        const name =
          teamData?.team?.name ??
          "";

        if (
          teamNamesEquivalent(
            name,
            match.homeName
          )
        ) {
          return {
            teamData,

            localTeamId:
              match.homeId,

            localTeamName:
              match.homeName,
          };
        }

        if (
          teamNamesEquivalent(
            name,
            match.awayName
          )
        ) {
          return {
            teamData,

            localTeamId:
              match.awayId,

            localTeamName:
              match.awayName,
          };
        }

        return {
          teamData,

          localTeamId:
            null,

          localTeamName:
            null,
        };
      }
    );

  const matched =
    mapped.filter(
      item =>
        item.localTeamId !==
        null
    );

  const unmatched =
    mapped.filter(
      item =>
        item.localTeamId ===
        null
    );

  if (
    matched.length === 1 &&
    unmatched.length === 1
  ) {
    const usedId =
      matched[0]
        .localTeamId;

    if (
      Number(
        usedId
      ) ===
      Number(
        match.homeId
      )
    ) {
      unmatched[0]
        .localTeamId =
        match.awayId;

      unmatched[0]
        .localTeamName =
        match.awayName;
    } else {
      unmatched[0]
        .localTeamId =
        match.homeId;

      unmatched[0]
        .localTeamName =
        match.homeName;
    }
  }

  if (
    mapped.some(
      item =>
        item.localTeamId ===
        null
    )
  ) {
    throw new MatchPendingError(
      [
        "No se pudieron mapear los equipos de API-Football.",
        `Local: ${match.homeName} vs ${match.awayName}.`,
        `API: ${responseTeams
          .map(
            item =>
              item?.team?.name ??
              "N/D"
          )
          .join(" vs ")}.`,
      ].join(" "),
      "team_mapping_failed"
    );
  }

  const ids =
    mapped.map(
      item =>
        Number(
          item.localTeamId
        )
    );

  if (
    new Set(
      ids
    ).size !==
    2
  ) {
    throw new MatchPendingError(
      `Mapeo duplicado de equipos en partido ${match.partidoId}`,
      "team_mapping_duplicated"
    );
  }

  return mapped;
}

// =========================================================
// PREPARAR JUGADORES
// =========================================================

function preparePlayers(
  responseTeams,
  match
) {
  const mappedTeams =
    mapResponseTeams(
      responseTeams,
      match
    );

  const players = [];

  for (
    const mapped
    of mappedTeams
  ) {
    const teamData =
      mapped.teamData;

    const teamPlayers =
      Array.isArray(
        teamData?.players
      )
        ? teamData.players
        : [];

    for (
      const item
      of teamPlayers
    ) {
      if (
        item?.player?.id ===
          null ||
        item?.player?.id ===
          undefined
      ) {
        continue;
      }

      const rawStats =
        item.statistics?.[0] ??
        {};

      const normalized =
        normalizeApiFootballPlayerStats(
          rawStats
        );

      const games =
        rawStats?.games ??
        {};

      players.push({
        externalPlayerId:
          String(
            item.player.id
          ),

        name:
          String(
            item.player.name ??
            `Jugador ${item.player.id}`
          ).trim(),

        apiFootballTeamId:
          String(
            teamData
              ?.team
              ?.id ??
            ""
          ),

        apiFootballTeamName:
          teamData
            ?.team
            ?.name ??
          null,

        localTeamId:
          Number(
            mapped.localTeamId
          ),

        localTeamName:
          mapped.localTeamName,

        jersey:
          numberOrNull(
            games?.number
          ),

        position:
          positionLabel(
            games?.position
          ),

        substitute:
          games?.substitute ??
          null,

        rawPlayer:
          item.player,

        rawStats,

        normalized,

        availableStats:
          countAvailablePlayerStats(
            normalized
          ),
      });
    }
  }

  const localTeams =
    [
      ...new Set(
        players.map(
          player =>
            player.localTeamId
        )
      ),
    ];

  if (
    localTeams.length !==
    2
  ) {
    throw new MatchPendingError(
      `Jugadores no cubren ambos equipos en partido ${match.partidoId}`,
      "teams_without_players"
    );
  }

  return players;
}

// =========================================================
// PREPARAR PARTIDO
// =========================================================

async function prepareMatch(
  state,
  match
) {
  const cached =
    cacheStatus(
      state,
      match
    );

  console.log("");

  console.log(
    "----------------------------------------"
  );

  console.log(
    `${match.date} · ${match.homeName} vs ${match.awayName}`
  );

  console.log(
    `Partido local: ${match.partidoId}`
  );

  if (
    cached.complete &&
    !force
  ) {
    cachedMatches += 1;

    console.log(
      `♻️ CACHE: ${cached.homeCount} + ${cached.awayCount} jugadores`
    );

    return {
      match,

      cached: true,

      pending: false,

      players: [],

      apiFootballId:
        null,

      tsdbEventId:
        null,
    };
  }

  if (
    force
  ) {
    console.log(
      "⚠️ --force activo: se volverá a consultar."
    );
  }

  if (
    testQuota &&
    !quotaTestInjected
  ) {
    quotaTestInjected =
      true;

    const reason =
      "Cuota API-Football agotada simulada para verificar recuperación automática.";

    markApiFootballQuotaExhausted(
      reason
    );

    throw new MatchPendingError(
      reason,
      "api_quota_exhausted"
    );
  }

  if (
    apiFootballQuotaExhausted
  ) {
    throw new MatchPendingError(
      buildQuotaPendingReason(),
      "api_quota_exhausted"
    );
  }

  const resolved =
    await resolveApiFootballId(
      match
    );

  console.log(
    `Resolución fixture: ${resolved.resolution ?? "N/D"}`
  );

  console.log(
    `TheSportsDB: ${resolved.tsdbEventId ?? "N/D"}`
  );

  console.log(
    `API-Football: ${resolved.apiFootballId}`
  );

  const {
    body,
    remaining,
  } =
    await apiFootballGet(
      `/fixtures/players?fixture=${resolved.apiFootballId}`
    );

  const responseTeams =
    Array.isArray(
      body?.response
    )
      ? body.response
      : [];

  const players =
    preparePlayers(
      responseTeams,
      match
    );

  const homeCount =
    players.filter(
      player =>
        Number(
          player.localTeamId
        ) ===
        Number(
          match.homeId
        )
    ).length;

  const awayCount =
    players.filter(
      player =>
        Number(
          player.localTeamId
        ) ===
        Number(
          match.awayId
        )
    ).length;

  if (
    homeCount < 11 ||
    awayCount < 11
  ) {
    throw new MatchPendingError(
      `Cobertura insuficiente: ${homeCount} vs ${awayCount} jugadores`,
      "insufficient_player_coverage"
    );
  }

  console.log(
    `${match.homeName}: ${homeCount}`
  );

  console.log(
    `${match.awayName}: ${awayCount}`
  );

  console.log(
    `Requests API-Football restantes: ${remaining ?? "N/D"}`
  );

  if (
    apiFootballQuotaExhausted
  ) {
    console.warn(
      "⚠️ Esta fue la última solicitud disponible de API-Football. Los siguientes partidos no cacheados quedarán pendientes."
    );
  }

  return {
    match,

    cached: false,

    pending: false,

    apiFootballId:
      resolved.apiFootballId,

    tsdbEventId:
      resolved.tsdbEventId,

    players,
  };
}

async function prepareMatchSafely(
  state,
  match
) {
  if (
    testPending &&
    !pendingTestInjected
  ) {
    pendingTestInjected =
      true;

    const reason =
      "Pendiente simulado para verificar tolerancia a fallos.";

    console.log("");

    console.log(
      "----------------------------------------"
    );

    console.log(
      `${match.date} · ${match.homeName} vs ${match.awayName}`
    );

    console.log(
      `Partido local: ${match.partidoId}`
    );

    console.warn(
      `⚠️ PENDIENTE DE PRUEBA: ${reason}`
    );

    return {
      match,

      cached:
        false,

      pending:
        true,

      pendingCode:
        "test_pending",

      pendingReason:
        reason,

      apiFootballId:
        null,

      tsdbEventId:
        null,

      players: [],
    };
  }

  try {
    const result =
      await prepareMatch(
        state,
        match
      );

    return {
      ...result,

      pending:
        false,

      pendingCode:
        null,

      pendingReason:
        null,
    };
  } catch (error) {
    if (error instanceof HistoricalPlanAccessError &&
        isCompletedHistoricalMatch(match)) {
      const reason = "API-Football Free no permite consultar esa fecha.";
      console.warn(`HISTÓRICO OMITIDO · ${reason}`);
      return {
        match,
        cached: false,
        pending: true,
        historicalSkipped: true,
        pendingCode: "historical_plan_access",
        pendingReason: reason,
        apiFootballId: null,
        tsdbEventId: null,
        players: [],
      };
    }
    if (error.code === "api_quota_exhausted" ||
        !isCompletedHistoricalMatch(match)) {
      throw error;
    }
    if (
      !(
        error instanceof
        MatchPendingError
      )
    ) {
      throw error;
    }

    const reason =
      error.message;

    if (
      error.code ===
      "api_quota_exhausted"
    ) {
      console.warn(
        `⚠️ PENDIENTE POR CUOTA: ${reason}`
      );
    } else {
      console.warn(
        `⚠️ PENDIENTE: ${reason}`
      );
    }

    return {
      match,

      cached:
        false,

      pending:
        true,

      pendingCode:
        error.code ??
        "match_pending",

      pendingReason:
        reason,

      apiFootballId:
        null,

      tsdbEventId:
        null,

      players: [],
    };
  }
}

// =========================================================
// JUGADOR + FUENTE
// =========================================================

async function findOrCreatePlayer(
  player
) {
  const {
    data: existingSource,
    error: sourceError,
  } =
    await db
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
        player.externalPlayerId
      )
      .maybeSingle();

  if (
    sourceError
  ) {
    throw sourceError;
  }

  const sourceRaw = {
    provider:
      SOURCE,

    external_player_id:
      player.externalPlayerId,

    name:
      player.name,

    api_football_team_id:
      player.apiFootballTeamId,

    api_football_team_name:
      player.apiFootballTeamName,

    player:
      player.rawPlayer,
  };

  if (
    existingSource
  ) {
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
      player.position
    ) {
      updatePlayer
        .posicion_principal =
        player.position;
    }

    const {
      error:
        updatePlayerError,
    } =
      await db
        .from(
          "jugadores"
        )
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
      await db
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

      created:
        false,
    };
  }

  const {
    data: newPlayer,
    error: playerError,
  } =
    await db
      .from(
        "jugadores"
      )
      .insert({
        nombre:
          player.name,

        posicion_principal:
          player.position,

        activo:
          true,
      })
      .select(
        "id"
      )
      .single();

  if (
    playerError
  ) {
    throw playerError;
  }

  const {
    error:
      sourceInsertError,
  } =
    await db
      .from(
        "jugador_fuentes"
      )
      .insert({
        jugador_id:
          newPlayer.id,

        fuente:
          SOURCE,

        external_id:
          player.externalPlayerId,

        raw:
          sourceRaw,
      });

  if (
    sourceInsertError
  ) {
    throw sourceInsertError;
  }

  return {
    jugadorId:
      newPlayer.id,

    created:
      true,
  };
}

// =========================================================
// PARTIDO JUGADOR
// =========================================================

async function upsertMatchPlayer(
  player,
  jugadorId,
  partidoId
) {
  const row = {
    partido_id:
      partidoId,

    jugador_id:
      jugadorId,

    equipo_id:
      player.localTeamId,

    dorsal:
      player.jersey,

    lineup_type_id:
      null,

    position_id:
      null,

    posicion:
      player.position,

    formation_field:
      null,

    formation_position:
      null,
  };

  const {
    data,
    error,
  } =
    await db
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
      .select(
        "id"
      )
      .single();

  if (
    error
  ) {
    throw error;
  }

  return data.id;
}

// =========================================================
// ESTADÍSTICAS
// =========================================================

async function upsertPlayerStats(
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
    await db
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

  if (
    error
  ) {
    throw error;
  }
}

// =========================================================
// ESCRITURA
// =========================================================

async function writePrepared(
  preparedMatches
) {
  let createdPlayers = 0;

  let existingPlayers = 0;

  let playerRows = 0;

  let statsRows = 0;

  let pendingSkipped = 0;

  for (
    const prepared
    of preparedMatches
  ) {
    if (
      prepared.cached
    ) {
      continue;
    }

    if (
      prepared.pending
    ) {
      pendingSkipped +=
        1;

      continue;
    }

    console.log("");

    console.log(
      `💾 Guardando partido ${prepared.match.partidoId}...`
    );

    for (
      const player
      of prepared.players
    ) {
      const {
        jugadorId,
        created,
      } =
        await findOrCreatePlayer(
          player
        );

      if (
        created
      ) {
        createdPlayers +=
          1;
      } else {
        existingPlayers +=
          1;
      }

      const partidoJugadorId =
        await upsertMatchPlayer(
          player,
          jugadorId,
          prepared
            .match
            .partidoId
        );

      playerRows +=
        1;

      await upsertPlayerStats(
        partidoJugadorId,
        player.normalized
      );

      statsRows +=
        1;
    }
  }

  return {
    createdPlayers,
    existingPlayers,
    playerRows,
    statsRows,
    pendingSkipped,
  };
}

// =========================================================
// MAIN
// =========================================================

async function main() {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "API-FOOTBALL · PLAYER WINDOW SYNC"
  );

  console.log(
    "========================================"
  );

  console.log(
    writeMode
      ? "MODO: WRITE ⚠️"
      : "MODO: DRY RUN ✅"
  );

  console.log(
    `Rol: ${requestedRole}`
  );

  console.log(
    `Límite por rol: ${LIMIT}`
  );

  console.log(
    `Force: ${force ? "sí" : "no"}`
  );

  console.log(
    `Test pending: ${testPending ? "sí" : "no"}`
  );

  console.log(
    `Test quota: ${testQuota ? "sí" : "no"}`
  );

  const state =
    await loadState();

  console.log(
    `Filas analisis_partidos: ${state.membership.length}`
  );

  console.log(
    `Partidos locales: ${state.matches.length}`
  );

  console.log(
    `Equipos locales: ${state.teams.length}`
  );

  const membership =
    selectedMembership(
      state
    );

  if (
    membership.length ===
    0
  ) {
    throw new Error(
      "No hay partidos en analisis_partidos para la selección solicitada."
    );
  }

  const selectedMatches =
    membership.map(
      row =>
        localMatchContext(
          state,
          row
        )
    );

  console.log(
    `Partidos seleccionados: ${selectedMatches.length}`
  );

  const prepared = [];

  for (
    const match
    of selectedMatches
  ) {
    const result =
      await prepareMatchSafely(
        state,
        match
      );

    prepared.push(
      result
    );

    if (
      !result.cached &&
      !apiFootballQuotaExhausted
    ) {
      await sleep(
        2200
      );
    }
  }

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "PREVALIDACIÓN TERMINADA"
  );

  console.log(
    "========================================"
  );

  const pending =
    prepared.filter(
      item =>
        item.pending
    );

  const quotaPending =
    pending.filter(
      item =>
        item.pendingCode ===
        "api_quota_exhausted"
    );

  const resolvedNew =
    prepared.filter(
      item =>
        !item.cached &&
        !item.pending
    );

  console.table(
    prepared.map(
      item => ({
        partido:
          item.match.partidoId,

        fecha:
          item.match.date,

        encuentro:
          `${item.match.homeName} vs ${item.match.awayName}`,

        estado:
          item.cached
            ? "CACHE ✅"
            : item.pending
              ? item.pendingCode ===
                  "api_quota_exhausted"
                ? "CUOTA ⚠️"
                : item.historicalSkipped
                  ? "HISTÓRICO OMITIDO ⚠️"
                  : "PENDIENTE ⚠️"
              : "RESUELTO ✅",

        apiFootball:
          item.pending
            ? "N/D"
            : item.apiFootballId ??
              "CACHE",

        jugadores:
          item.cached
            ? "guardados"
            : item.pending
              ? "N/D"
              : item.players.length,
      })
    )
  );

  console.log(
    `Partidos seleccionados: ${prepared.length}`
  );

  console.log(
    `Desde caché: ${cachedMatches}`
  );

  console.log(
    `Nuevos resueltos: ${resolvedNew.length}`
  );

  console.log(
    `Pendientes: ${pending.length}`
  );

  console.log(
    `Pendientes por cuota: ${quotaPending.length}`
  );

  if (
    pending.length > 0
  ) {
    console.log("");

    console.log(
      "⚠️ PARTIDOS PENDIENTES"
    );

    for (
      const item
      of pending
    ) {
      console.log(
        `- ${item.match.date} · ${item.match.homeName} vs ${item.match.awayName}`
      );

      console.log(
        `  ${item.pendingCode}: ${item.pendingReason}`
      );
    }
  }

  console.log("");

  console.log(
    `Cuota API-Football agotada: ${apiFootballQuotaExhausted ? "sí ⚠️" : "no"}`
  );

  console.log(
    `TheSportsDB calls: ${tsdbCalls}`
  );

  console.log(
    `API-Football calls: ${apiFootballCalls}`
  );

  // =======================================================
  // DRY RUN
  // =======================================================

  if (
    !writeMode
  ) {
    console.log("");

    console.log(
      "========================================"
    );

    console.log(
      pending.length > 0
        ? "DRY RUN TERMINADO ⚠️"
        : "DRY RUN TERMINADO ✅"
    );

    console.log(
      "========================================"
    );

    console.log(
      "No se escribió nada en Supabase."
    );

    if (
      pending.length > 0
    ) {
      console.log(
        `${pending.length} partido(s) quedaron pendientes sin abortar la ejecución.`
      );
    }

    if (
      quotaPending.length > 0
    ) {
      console.log(
        "Los pendientes por cuota podrán reintentarse automáticamente cuando API-Football vuelva a tener solicitudes disponibles."
      );
    }

    return;
  }

  // =======================================================
  // WRITE
  // =======================================================

  const writeResult =
    await writePrepared(
      prepared
    );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    pending.length > 0
      ? "SINCRONIZACIÓN TERMINADA ⚠️"
      : "SINCRONIZACIÓN TERMINADA ✅"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Jugadores nuevos: ${writeResult.createdPlayers}`
  );

  console.log(
    `Jugadores existentes: ${writeResult.existingPlayers}`
  );

  console.log(
    `partido_jugadores procesados: ${writeResult.playerRows}`
  );

  console.log(
    `estadisticas_jugador_partido procesadas: ${writeResult.statsRows}`
  );

  console.log(
    `Partidos pendientes omitidos: ${writeResult.pendingSkipped}`
  );

  console.log(
    `Pendientes por cuota: ${quotaPending.length}`
  );

  console.log(
    `Partidos desde caché: ${cachedMatches}`
  );

  console.log(
    `Cuota API-Football agotada: ${apiFootballQuotaExhausted ? "sí ⚠️" : "no"}`
  );

  console.log(
    `TheSportsDB calls: ${tsdbCalls}`
  );

  console.log(
    `API-Football calls: ${apiFootballCalls}`
  );

  console.log("");

  console.log(
    "La próxima ejecución reutilizará los partidos completos ya guardados."
  );

  if (
    pending.length > 0
  ) {
    console.log(
      "Los partidos pendientes no escribieron datos parciales ni inventados y podrán reintentarse en una ejecución futura."
    );
  }

  if (
    quotaPending.length > 0
  ) {
    console.log(
      "La falta de cuota de API-Football no abortó la sincronización."
    );
  }
}

// =========================================================
// RUN
// =========================================================

main().catch(
  error => {
    let message =
      error instanceof Error
        ? error.message
        : String(error);

    for (
      const secret of [
        process.env.API_FOOTBALL_KEY,
        process.env.SUPABASE_SECRET_KEY,
        process.env.GOAL_API_KEY,
      ]
    ) {
      if (
        secret
      ) {
        message =
          message.replaceAll(
            secret,
            "[REDACTED]"
          );
      }
    }

    console.error("");

    console.error(
      "SINCRONIZACIÓN ABORTADA"
    );

    console.error("");

    console.error(
      message
    );

    console.error(
      JSON.stringify({
        tsdbCalls,
        apiFootballCalls,
        cachedMatches,
        apiFootballQuotaExhausted,
      })
    );

    process.exitCode = 1;
  }
);
