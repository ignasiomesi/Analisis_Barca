import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
} from "./lib/goal-api.mjs";

import {
  classifyFormationGridRole,
} from "../src/lib/tactics/formation-role.ts";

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

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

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

if (!API_FOOTBALL_KEY) {
  throw new Error(
    "Falta API_FOOTBALL_KEY en .env.local"
  );
}

// =========================================================
// CONFIG
// =========================================================

const SOURCE =
  "api-football";

const THESPORTSDB_BASE =
  "https://www.thesportsdb.com/api/v1/json/123";

const API_FOOTBALL_BASE =
  "https://v3.football.api-sports.io";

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

const WRITE =
  process.argv.includes(
    "--write"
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
  WRITE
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

const requestedLimit =
  Number(
    getArg("limit") ??
    "1"
  );

const LIMIT =
  Number.isFinite(
    requestedLimit
  )
    ? Math.max(
        1,
        Math.min(
          20,
          Math.trunc(
            requestedLimit
          )
        )
      )
    : 1;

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
// CONTADORES
// =========================================================

let tsdbCalls =
  0;

let apiFootballCalls =
  0;

let cachedMatches =
  0;

let updatedRows =
  0;

// =========================================================
// ESTADO DE CUOTA API-FOOTBALL
// =========================================================

let apiFootballQuotaExhausted =
  false;

let apiFootballQuotaReason =
  null;

// =========================================================
// CACHÉ API-FOOTBALL POR FECHA
// =========================================================

const apiFootballFixturesByDateCache =
  new Map();

// =========================================================
// HELPERS
// =========================================================

class HistoricalPlanAccessError extends Error {
  constructor(message) {
    super(message);
    this.name = "HistoricalPlanAccessError";
    this.code = "historical_plan_access";
  }
}

function isCompletedHistoricalMatch(fixture) {
  return new Set(["FINISHED", "AFTER_ET", "AFTER_PEN", "FT", "AET", "PEN"])
    .has(String(fixture.matchStatus ?? "").toUpperCase()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(fixture.date) &&
    fixture.date < new Date().toISOString().slice(0, 10);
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

function sleep(ms) {
  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
}

function normalizeText(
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

function dateOnly(
  value
) {
  return String(
    value ?? ""
  ).slice(
    0,
    10
  );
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
      `Columnas disponibles: ${Object.keys(first).join(", ")}`,
    ].join(" ")
  );
}

// =========================================================
// DETECCIÓN DE CUOTA
// =========================================================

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
    )
  ) {
    return true;
  }

  if (
    errorText.includes(
      "rate limit"
    )
  ) {
    return true;
  }

  if (
    errorText.includes(
      "too many request"
    )
  ) {
    return true;
  }

  if (
    errorText.includes(
      "daily limit"
    )
  ) {
    return true;
  }

  if (
    errorText.includes(
      "request limit"
    )
  ) {
    return true;
  }

  if (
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

// =========================================================
// NOMBRES DE EQUIPOS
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
      "getafe"
    )
  ) {
    return [
      "Getafe",
      "Getafe CF",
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

  if (
    normalized.includes(
      "partizan"
    )
  ) {
    return [
      "Partizan",
      "FK Partizan",
    ];
  }

  if (
    normalized.includes(
      "athletic"
    ) &&
    (
      normalized.includes(
        "club"
      ) ||
      normalized.includes(
        "bilbao"
      )
    )
  ) {
    return [
      "Athletic Club",
      "Athletic Bilbao",
    ];
  }

  if (
    normalized.includes(
      "alaves"
    )
  ) {
    return [
      "Alavés",
      "Alaves",
      "Deportivo Alavés",
      "Deportivo Alaves",
    ];
  }

  return [
    name,
  ];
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

  for (
    const leftName
    of leftNames
  ) {
    for (
      const rightName
      of rightNames
    ) {
      if (
        leftName ===
        rightName
      ) {
        return true;
      }

      if (
        leftName.length >=
          5 &&
        rightName.length >=
          5 &&
        (
          leftName.includes(
            rightName
          ) ||
          rightName.includes(
            leftName
          )
        )
      ) {
        return true;
      }
    }
  }

  return false;
}

function sportsDbNameVariants(
  home,
  away
) {
  const output = [];

  for (
    const homeName
    of teamNameVariants(
      home
    )
  ) {
    for (
      const awayName
      of teamNameVariants(
        away
      )
    ) {
      output.push(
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
      output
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
      fixture.date
  ) {
    return false;
  }

  const eventName =
    normalizeText(
      event.strEvent
    );

  const homeMatches =
    teamNameVariants(
      fixture.homeName
    )
      .map(
        normalizeText
      )
      .some(
        name =>
          eventName.includes(
            name
          )
      );

  const awayMatches =
    teamNameVariants(
      fixture.awayName
    )
      .map(
        normalizeText
      )
      .some(
        name =>
          eventName.includes(
            name
          )
      );

  return (
    homeMatches &&
    awayMatches
  );
}

// =========================================================
// FIXTURE OVERRIDES
// =========================================================

function fixtureOverrideKey(
  fixture
) {
  return [
    fixture.date,
    normalizeText(
      fixture.homeName
    ),
    normalizeText(
      fixture.awayName
    ),
  ].join("|");
}

const API_FOOTBALL_FIXTURE_OVERRIDES =
  new Map([
    [
      [
        "2026-09-17",
        normalizeText(
          "Real Betis"
        ),
        normalizeText(
          "Getafe"
        ),
      ].join("|"),
      "1570386",
    ],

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
        "2026-04-25",
        normalizeText(
          "Getafe"
        ),
        normalizeText(
          "Barcelona"
        ),
      ].join("|"),
      "1391133",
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
  tsdbCalls +=
    1;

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
  /*
   * Si ya sabemos que la cuota se agotó,
   * no hacemos otra llamada innecesaria.
   */
  if (
    apiFootballQuotaExhausted
  ) {
    throw new MatchPendingError(
      buildQuotaPendingReason(),
      "api_quota_exhausted"
    );
  }

  apiFootballCalls +=
    1;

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

  /*
   * Cuota agotada (fatal):
   *
   * Debe abortar para no ocultar un fallo operativo.
   */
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
        "El lineup quedará pendiente y podrá reintentarse en una ejecución futura.",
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

  /*
   * Otros errores HTTP siguen siendo errores reales.
   * No queremos ocultar problemas de autenticación,
   * configuración, servidor, etc.
   */
  if (!response.ok) {
    throw new Error(
      `API-Football HTTP ${response.status}`
    );
  }

  if (!body || !Array.isArray(body.response) ||
      !body.errors || typeof body.errors !== "object" ||
      body.response.some(item => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new Error("API-Football: respuesta con formato inválido");
  }

  // Solo la restricción del plan Free por fecha tiene una excepción histórica.
  if (
    body?.errors &&
    Object.keys(
      body.errors
    ).length >
      0
  ) {
    const errors = body.errors;
    if (!Array.isArray(errors) && Object.keys(errors).length === 1 &&
        typeof errors.plan === "string" &&
        /^Free plans do not have access to this date(?:, try from \d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2})?\.?$/i.test(errors.plan.trim())) {
      throw new HistoricalPlanAccessError(errors.plan);
    }
    throw new Error(
      `API-Football: ${JSON.stringify(
        body.errors
      )}`
    );
  }

  if (path.startsWith("/fixtures/lineups?") && body.response.some(item =>
    !Number.isInteger(item.team?.id) || typeof item.team?.name !== "string" ||
    !Array.isArray(item.startXI) || item.startXI.some(entry =>
      !Number.isInteger(entry?.player?.id) || typeof entry?.player?.name !== "string")
  )) {
    throw new Error("API-Football: alineación con formato inválido");
  }

  /*
   * Si esta llamada fue válida pero consumió
   * la última solicitud disponible, dejamos pasar
   * este resultado y bloqueamos llamadas posteriores.
   */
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
      "API-Football informó 0 solicitudes restantes. Los siguientes lineups no cacheados quedarán pendientes hasta una ejecución futura."
    );
  }

  return {
    body,

    remaining,
  };
}

// =========================================================
// BRIDGE → API-FOOTBALL FIXTURE
// =========================================================

async function resolveApiFootballFixtureId(
  fixture
) {
  // -------------------------------------------------------
  // 0. OVERRIDE
  // -------------------------------------------------------

  const override =
    API_FOOTBALL_FIXTURE_OVERRIDES.get(
      fixtureOverrideKey(
        fixture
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

      resolution:
        "override",
    };
  }

  // -------------------------------------------------------
  // 1. THESPORTSDB POR NOMBRE
  // -------------------------------------------------------

  const variants =
    sportsDbNameVariants(
      fixture.homeName,
      fixture.awayName
    );

  let selectedEvent =
    null;

  for (
    const variant
    of variants
  ) {
    const payload =
      await sportsDbGet(
        `searchevents.php?e=${encodeURIComponent(
          variant
        )}&d=${fixture.date}`
      );

    const events =
      Array.isArray(
        payload?.event
      )
        ? payload.event
        : Array.isArray(
            payload?.events
          )
          ? payload.events
          : [];

    selectedEvent =
      events.find(
        event =>
          eventMatchesFixture(
            event,
            fixture
          )
      ) ??
      null;

    if (
      selectedEvent
    ) {
      break;
    }

    await sleep(
      2200
    );
  }

  // -------------------------------------------------------
  // 2. THESPORTSDB EVENTOS DEL DÍA
  // -------------------------------------------------------

  if (
    !selectedEvent
  ) {
    console.log(
      "TheSportsDB búsqueda por nombre sin resultado."
    );

    console.log(
      "Probando eventos del día..."
    );

    const dayPayload =
      await sportsDbGet(
        `eventsday.php?d=${fixture.date}&s=Soccer`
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

    selectedEvent =
      dayEvents.find(
        event =>
          eventMatchesFixture(
            event,
            fixture
          )
      ) ??
      null;
  }

  // -------------------------------------------------------
  // 3. THESPORTSDB → idApiFootball
  // -------------------------------------------------------

  if (
    selectedEvent
  ) {
    await sleep(
      2200
    );

    const stats =
      await sportsDbGet(
        `lookupeventstats.php?id=${selectedEvent.idEvent}`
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

    if (
      apiFootballId
    ) {
      return {
        tsdbEventId:
          String(
            selectedEvent.idEvent
          ),

        apiFootballId:
          String(
            apiFootballId
          ),

        resolution:
          "thesportsdb",
      };
    }

    console.log(
      "TheSportsDB encontró el partido pero no entregó idApiFootball."
    );
  }

  // -------------------------------------------------------
  // 4. FALLBACK API-FOOTBALL POR FECHA
  // -------------------------------------------------------

  let dayFixtures =
    apiFootballFixturesByDateCache.get(
      fixture.date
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
          fixture.date
        )}`
      );

    dayFixtures =
      Array.isArray(
        body?.response
      )
        ? body.response
        : [];

    apiFootballFixturesByDateCache.set(
      fixture.date,
      dayFixtures
    );

    console.log(
      `API-Football devolvió ${dayFixtures.length} fixtures para ${fixture.date}.`
    );

    console.log(
      `Requests API-Football restantes: ${remaining ?? "N/D"}`
    );
  } else {
    console.log(
      `♻️ CACHE API-Football fecha ${fixture.date}: ${dayFixtures.length} fixtures`
    );
  }

  const candidates =
    dayFixtures.filter(
      item =>
        teamNamesEquivalent(
          item?.teams?.home?.name,
          fixture.homeName
        ) &&
        teamNamesEquivalent(
          item?.teams?.away?.name,
          fixture.awayName
        )
    );

  if (
    candidates.length ===
    1
  ) {
    const apiFootballId =
      candidates[0]
        ?.fixture
        ?.id;

    if (
      apiFootballId !==
        null &&
      apiFootballId !==
        undefined
    ) {
      console.log(
        `✅ Fixture resuelto por API-Football/date: ${apiFootballId}`
      );

      return {
        tsdbEventId:
          selectedEvent?.idEvent
            ? String(
                selectedEvent.idEvent
              )
            : null,

        apiFootballId:
          String(
            apiFootballId
          ),

        resolution:
          "api-football-date",
      };
    }
  }

  if (
    candidates.length >
    1
  ) {
    throw new MatchPendingError(
      [
        "API-Football devolvió más de un fixture compatible.",
        `${fixture.date} ${fixture.homeName} vs ${fixture.awayName}.`,
        `IDs: ${candidates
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
      `${fixture.date} ${fixture.homeName} vs ${fixture.awayName}.`,
      "No hubo override, TheSportsDB no entregó idApiFootball",
      "y API-Football/date no encontró coincidencia exacta.",
    ].join(" "),
    "fixture_not_found"
  );
}

// =========================================================
// LINE SIZES DESDE GRID
// =========================================================

function parseGrid(
  grid
) {
  const match =
    String(
      grid ?? ""
    ).match(
      /^(\d+):(\d+)$/
    );

  if (!match) {
    return null;
  }

  return {
    field:
      Number(
        match[1]
      ),

    position:
      Number(
        match[2]
      ),
  };
}

function buildLineSizes(
  startXI
) {
  const lineSizes = {};

  for (
    const item
    of startXI
  ) {
    const parsed =
      parseGrid(
        item
          ?.player
          ?.grid
      );

    if (
      !parsed ||
      parsed.field ===
        1
    ) {
      continue;
    }

    lineSizes[
      parsed.field
    ] =
      Math.max(
        lineSizes[
          parsed.field
        ] ??
        0,

        parsed.position
      );
  }

  return lineSizes;
}

// =========================================================
// CARGA ESTADO LOCAL
// =========================================================

async function loadState() {
  const [
    teamsResult,
    analysisResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "equipos"
        )
        .select("*"),

      supabase
        .from(
          "analisis_partidos"
        )
        .select("*")
        .order(
          "posicion",
          {
            ascending:
              true,
          }
        ),
    ]);

  if (
    teamsResult.error
  ) {
    throw new Error(
      `equipos: ${teamsResult.error.message}`
    );
  }

  if (
    analysisResult.error
  ) {
    throw new Error(
      `analisis_partidos: ${analysisResult.error.message}`
    );
  }

  const teams =
    teamsResult.data ??
    [];

  const membership =
    analysisResult.data ??
    [];

  if (
    membership.length ===
    0
  ) {
    throw new Error(
      "analisis_partidos está vacío."
    );
  }

  const partidoIdKey =
    detectKey(
      membership,
      [
        "partido_id",
        "id_partido",
        "match_id",
      ],
      "partido_id"
    );

  const partidoIds =
    uniqueNumbers(
      membership.map(
        row =>
          row[
            partidoIdKey
          ]
      )
    );

  const {
    data:
      matches,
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
        partidoIds
      );

  if (
    matchesError
  ) {
    throw new Error(
      `partidos: ${matchesError.message}`
    );
  }

  return {
    teams,
    membership,
    matches:
      matches ??
      [],
    partidoIdKey,
  };
}

// =========================================================
// BARCELONA
// =========================================================

function findBarcelona(
  teams
) {
  return (
    teams.find(
      team => {
        const name =
          normalizeText(
            team.nombre ??
            team.name
          );

        return (
          name ===
            "barcelona" ||
          name ===
            "fc barcelona"
        );
      }
    ) ??
    teams.find(
      team =>
        normalizeText(
          team.nombre ??
          team.name
        ).includes(
          "barcelona"
        )
    ) ??
    null
  );
}

// =========================================================
// FILAS DE UN ROL
// =========================================================

function getRoleRows(
  membership,
  role,
  limit = LIMIT
) {
  return membership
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
      limit
    );
}

// =========================================================
// DETECTAR EQUIPO OBJETIVO
// =========================================================

function detectTargetTeam({
  role,
  roleRows,
  matches,
  teams,
  partidoIdKey,
  barcaId,
}) {
  if (
    role ===
    "barcelona"
  ) {
    return (
      teams.find(
        team =>
          Number(
            team.id
          ) ===
          Number(
            barcaId
          )
      ) ??
      null
    );
  }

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

  const counts =
    new Map();

  for (
    const row
    of roleRows
  ) {
    const match =
      matchById.get(
        Number(
          row[
            partidoIdKey
          ]
        )
      );

    if (!match) {
      continue;
    }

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
        Number(
          barcaId
        )
      ) {
        continue;
      }

      counts.set(
        teamId,
        (
          counts.get(
            teamId
          ) ??
          0
        ) + 1
      );
    }
  }

  const winner =
    [
      ...counts.entries(),
    ].sort(
      (a, b) =>
        b[1] -
        a[1]
    )[0];

  if (!winner) {
    return null;
  }

  return (
    teams.find(
      team =>
        Number(
          team.id
        ) ===
        Number(
          winner[0]
        )
    ) ??
    null
  );
}

// =========================================================
// FIXTURES DE LA VENTANA
// =========================================================

function buildRoleFixtures({
  teams,
  matches,
  roleRows,
  partidoIdKey,
}) {
  if (
    matches.length ===
    0
  ) {
    return [];
  }

  const dateKey =
    detectKey(
      matches,
      [
        "fecha",
        "match_date",
        "date",
      ],
      "fecha"
    );

  const homeKey =
    detectKey(
      matches,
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
      matches,
      [
        "equipo_visitante_id",
        "visitante_id",
        "away_team_id",
        "away_id",
      ],
      "equipo visitante"
    );

  const teamById =
    new Map(
      teams.map(
        team => [
          Number(
            team.id
          ),
          team,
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

  return roleRows
    .map(
      row => {
        const match =
          matchById.get(
            Number(
              row[
                partidoIdKey
              ]
            )
          );

        if (!match) {
          return null;
        }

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

        const home =
          teamById.get(
            homeId
          );

        const away =
          teamById.get(
            awayId
          );

        const rawDate =
          match[
            dateKey
          ];

        return {
          matchStatus: match.estado,
          partidoId:
            Number(
              match.id
            ),

          date:
            dateOnly(
              rawDate
            ),

          timestamp:
            new Date(
              rawDate
            ).getTime(),

          homeId,

          awayId,

          homeName:
            String(
              home?.nombre ??
              home?.name ??
              `Equipo ${homeId}`
            ),

          awayName:
            String(
              away?.nombre ??
              away?.name ??
              `Equipo ${awayId}`
            ),
        };
      }
    )
    .filter(Boolean);
}

// =========================================================
// DATOS LOCALES DE JUGADORES
// =========================================================

async function loadPlayerMappings({
  partidoIds,
  targetTeamId,
}) {
  const [
    sourcesResult,
    matchPlayersResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "jugador_fuentes"
        )
        .select(
          "jugador_id, fuente, external_id"
        )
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
          partidoIds
        )
        .eq(
          "equipo_id",
          targetTeamId
        ),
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

  const sources =
    sourcesResult.data ??
    [];

  const matchPlayers =
    matchPlayersResult.data ??
    [];

  const playerIdByExternal =
    new Map();

  for (
    const source
    of sources
  ) {
    playerIdByExternal.set(
      String(
        source.external_id
      ),

      Number(
        source.jugador_id
      )
    );
  }

  const matchPlayerByKey =
    new Map();

  for (
    const row
    of matchPlayers
  ) {
    matchPlayerByKey.set(
      `${Number(
        row.partido_id
      )}:${Number(
        row.jugador_id
      )}`,

      row
    );
  }

  return {
    playerIdByExternal,
    matchPlayerByKey,
    matchPlayers,
  };
}

// =========================================================
// CACHE
// =========================================================

function cachedStarterCount(
  partidoId,
  matchPlayers
) {
  return matchPlayers.filter(
    row =>
      Number(
        row.partido_id
      ) ===
        Number(
          partidoId
        ) &&
      row.formation_field !==
        null &&
      row.formation_field !==
        undefined &&
      row.formation_position !==
        null &&
      row.formation_position !==
        undefined
  ).length;
}

// =========================================================
// PREPARAR LINEUP
// =========================================================

function prepareTeamLineup({
  fixture,
  responseTeams,
  targetTeamName,
  playerIdByExternal,
  matchPlayerByKey,
}) {
  const target =
    responseTeams.find(
      teamData =>
        teamNamesEquivalent(
          teamData
            ?.team
            ?.name,
          targetTeamName
        )
    );

  if (!target) {
    throw new MatchPendingError(
      [
        `API-Football no devolvió la alineación de ${targetTeamName}.`,
        `Equipos recibidos: ${responseTeams
          .map(
            team =>
              team?.team?.name ??
              "N/D"
          )
          .join(", ")}`,
      ].join(" "),
      "lineup_not_found"
    );
  }

  const startXI =
    Array.isArray(
      target.startXI
    )
      ? target.startXI
      : [];

  if (
    startXI.length !==
    11
  ) {
    throw new MatchPendingError(
      `Alineación inicial inesperada para ${targetTeamName}: ${startXI.length} jugadores.`,
      "invalid_starting_xi"
    );
  }

  const lineSizes =
    buildLineSizes(
      startXI
    );

  const prepared = [];

  for (
    const item
    of startXI
  ) {
    const apiPlayerId =
      item
        ?.player
        ?.id;

    const grid =
      item
        ?.player
        ?.grid;

    const position =
      item
        ?.player
        ?.pos;

    if (
      apiPlayerId ===
        null ||
      apiPlayerId ===
        undefined
    ) {
      throw new MatchPendingError(
        `Titular sin player.id: ${item?.player?.name ?? "desconocido"}`,
        "starter_without_player_id"
      );
    }

    const parsed =
      parseGrid(
        grid
      );

    if (!parsed) {
      throw new MatchPendingError(
        `Titular sin grid válido: ${item?.player?.name ?? apiPlayerId}`,
        "starter_without_grid"
      );
    }

    const localPlayerId =
      playerIdByExternal.get(
        String(
          apiPlayerId
        )
      );

    if (!localPlayerId) {
      throw new MatchPendingError(
        `No existe jugador_fuentes api-football para ${item?.player?.name ?? apiPlayerId} (${apiPlayerId})`,
        "player_mapping_not_found"
      );
    }

    const partidoJugador =
      matchPlayerByKey.get(
        `${fixture.partidoId}:${localPlayerId}`
      );

    if (!partidoJugador) {
      throw new MatchPendingError(
        `No existe partido_jugadores para ${item?.player?.name ?? apiPlayerId} en partido ${fixture.partidoId}`,
        "match_player_not_found"
      );
    }

    const role =
      classifyFormationGridRole({
        position,

        grid,

        lineSizes,
      });

    prepared.push({
      partidoJugadorId:
        Number(
          partidoJugador.id
        ),

      externalId:
        String(
          apiPlayerId
        ),

      name:
        String(
          item
            ?.player
            ?.name ??
          apiPlayerId
        ),

      genericPosition:
        position ??
        null,

      grid,

      formationField:
        parsed.field,

      formationPosition:
        parsed.position,

      role,
    });
  }

  return {
    formation:
      target.formation ??
      null,

    lineSizes,

    players:
      prepared,
  };
}

// =========================================================
// WRITE
// =========================================================

async function writePreparedLineup(
  prepared
) {
  for (
    const player
    of prepared.players
  ) {
    const {
      error,
    } =
      await supabase
        .from(
          "partido_jugadores"
        )
        .update({
          formation_field:
            player
              .formationField,

          formation_position:
            player
              .formationPosition,
        })
        .eq(
          "id",
          player
            .partidoJugadorId
        );

    if (error) {
      throw new Error(
        `partido_jugadores ${player.partidoJugadorId}: ${error.message}`
      );
    }

    updatedRows +=
      1;
  }
}

// =========================================================
// CREAR ITEM PENDIENTE
// =========================================================

function buildPendingItem({
  role,
  targetTeamId,
  targetTeamName,
  fixture,
  code,
  reason,
}) {
  return {
    role,

    targetTeamId,

    targetTeamName,

    fixture,

    cached:
      false,

    pending:
      true,

    pendingCode:
      code,

    pendingReason:
      reason,

    apiFootballId:
      null,

    formation:
      null,

    starters:
      0,

    prepared:
      null,
  };
}

// =========================================================
// PROCESAR UN ROL
// =========================================================

async function processRole({
  role,
  state,
  barcaId,
}) {
  /*
   * Para identificar correctamente al equipo de la ventana
   * rival usamos hasta 20 partidos independientemente
   * del --limit.
   *
   * --limit controla cuántos fixtures procesamos,
   * no qué equipo representa la ventana.
   */
  const detectionRoleRows =
    getRoleRows(
      state.membership,
      role,
      20
    );

  const roleRows =
    detectionRoleRows.slice(
      0,
      LIMIT
    );

  if (
    roleRows.length ===
    0
  ) {
    throw new Error(
      `No existen partidos con rol=${role}.`
    );
  }

  const targetTeam =
    detectTargetTeam({
      role,

      roleRows:
        detectionRoleRows,

      matches:
        state.matches,

      teams:
        state.teams,

      partidoIdKey:
        state.partidoIdKey,

      barcaId,
    });

  if (!targetTeam) {
    throw new Error(
      `No pude detectar el equipo para rol=${role}.`
    );
  }

  const targetTeamId =
    Number(
      targetTeam.id
    );

  const targetTeamName =
    String(
      targetTeam.nombre ??
      targetTeam.name ??
      `Equipo ${targetTeamId}`
    );

  const fixtures =
    buildRoleFixtures({
      teams:
        state.teams,

      matches:
        state.matches,

      roleRows,

      partidoIdKey:
        state.partidoIdKey,
    });

  if (
    fixtures.length ===
    0
  ) {
    throw new Error(
      `No encontré fixtures para rol=${role}.`
    );
  }

  for (
    const fixture
    of fixtures
  ) {
    if (
      fixture.homeId !==
        targetTeamId &&
      fixture.awayId !==
        targetTeamId
    ) {
      throw new Error(
        `El partido ${fixture.partidoId} no contiene a ${targetTeamName}.`
      );
    }
  }

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    `VENTANA: ${role.toUpperCase()}`
  );

  console.log(
    "========================================"
  );

  console.log(
    `Equipo objetivo: ${targetTeamName}`
  );

  console.log(
    `Equipo local ID: ${targetTeamId}`
  );

  console.log(
    `Partidos seleccionados: ${fixtures.length}`
  );

  const mappings =
    await loadPlayerMappings({
      partidoIds:
        fixtures.map(
          fixture =>
            fixture.partidoId
        ),

      targetTeamId,
    });

  const preparedItems =
    [];

  for (
    const fixture
    of fixtures
  ) {
    console.log("");

    console.log(
      "----------------------------------------"
    );

    console.log(
      `${fixture.date} · ${fixture.homeName} vs ${fixture.awayName}`
    );

    console.log(
      `Partido local: ${fixture.partidoId}`
    );

    // =====================================================
    // TEST CONTROLADO DE PENDIENTE
    // =====================================================

    if (
      testPending &&
      !pendingTestInjected
    ) {
      pendingTestInjected =
        true;

      const reason =
        "Pendiente simulado para verificar tolerancia a fallos.";

      console.warn(
        `⚠️ PENDIENTE DE PRUEBA: ${reason}`
      );

      preparedItems.push(
        buildPendingItem({
          role,
          targetTeamId,
          targetTeamName,
          fixture,
          code:
            "test_pending",
          reason,
        })
      );

      continue;
    }

    // =====================================================
    // CACHE
    // =====================================================

    const cached =
      cachedStarterCount(
        fixture.partidoId,
        mappings.matchPlayers
      );

    if (
      cached >=
      11
    ) {
      cachedMatches +=
        1;

      console.log(
        `♻️ CACHE: ${cached} jugadores de ${targetTeamName} con grid`
      );

      preparedItems.push({
        role,

        targetTeamId,

        targetTeamName,

        fixture,

        cached:
          true,

        pending:
          false,

        pendingCode:
          null,

        pendingReason:
          null,

        apiFootballId:
          null,

        formation:
          "CACHE",

        starters:
          cached,

        prepared:
          null,
      });

      continue;
    }

    // =====================================================
    // TEST CONTROLADO DE CUOTA
    // =====================================================

    /*
     * Se inyecta solamente cuando encontramos el primer
     * partido NO cacheado.
     *
     * Así podemos comprobar el comportamiento real sin
     * consumir solicitudes de API-Football.
     */
    if (testQuota && !quotaTestInjected) {
      quotaTestInjected = true;
      markApiFootballQuotaExhausted("Cuota API-Football agotada simulada.");
    }
    if (apiFootballQuotaExhausted) {
      throw new Error(buildQuotaPendingReason());
    }

    // =====================================================
    // PARTIDO NO CACHEADO
    // =====================================================

    try {
      const resolved =
        await resolveApiFootballFixtureId(
          fixture
        );

      console.log(
        `Resolución: ${resolved.resolution}`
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
          `/fixtures/lineups?fixture=${resolved.apiFootballId}`
        );

      const responseTeams =
        Array.isArray(
          body?.response
        )
          ? body.response
          : [];

      const prepared =
        prepareTeamLineup({
          fixture,

          responseTeams,

          targetTeamName,

          playerIdByExternal:
            mappings
              .playerIdByExternal,

          matchPlayerByKey:
            mappings
              .matchPlayerByKey,
        });

      console.log(
        `Formación ${targetTeamName}: ${prepared.formation ?? "N/D"}`
      );

      console.log(
        `Titulares mapeados: ${prepared.players.length}/11`
      );

      if (
        remaining !==
          null &&
        remaining !==
          undefined
      ) {
        console.log(
          `Requests API-Football restantes: ${remaining}`
        );
      }

      if (
        apiFootballQuotaExhausted
      ) {
        console.warn(
          "⚠️ Esta fue la última solicitud disponible de API-Football. Los siguientes partidos no cacheados quedarán pendientes."
        );
      }

      console.table(
        prepared.players.map(
          player => ({
            jugador:
              player.name,

            pos:
              player.genericPosition,

            grid:
              player.grid,

            field:
              player.formationField,

            slot:
              player.formationPosition,

            rol:
              player.role,
          })
        )
      );

      preparedItems.push({
        role,

        targetTeamId,

        targetTeamName,

        fixture,

        cached:
          false,

        pending:
          false,

        pendingCode:
          null,

        pendingReason:
          null,

        apiFootballId:
          resolved.apiFootballId,

        formation:
          prepared.formation ??
          "N/D",

        starters:
          prepared.players.length,

        prepared,
      });
    } catch (
      error
    ) {
      if (error instanceof HistoricalPlanAccessError &&
          isCompletedHistoricalMatch(fixture)) {
        const reason = "API-Football Free no permite consultar esa fecha.";
        console.warn(`HISTÓRICO OMITIDO · ${reason}`);
        preparedItems.push({
          ...buildPendingItem({ role, targetTeamId, targetTeamName, fixture,
            code: "historical_plan_access", reason }),
          historicalSkipped: true,
        });
        continue;
      }
      if (error.code === "api_quota_exhausted" ||
          error.code === "invalid_starting_xi" ||
          !isCompletedHistoricalMatch(fixture)) {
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

      preparedItems.push(
        buildPendingItem({
          role,
          targetTeamId,
          targetTeamName,
          fixture,
          code:
            error.code ??
            "match_pending",
          reason,
        })
      );
    }

    /*
     * Si acabamos de descubrir que la cuota quedó en cero,
     * no tiene sentido esperar antes del siguiente fixture:
     * los siguientes serán marcados pendientes desde caché
     * de estado, sin llamar a API-Football.
     */
    if (
      !apiFootballQuotaExhausted
    ) {
      await sleep(
        2200
      );
    }
  }

  return {
    role,

    targetTeamId,

    targetTeamName,

    fixtures,

    preparedItems,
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
    "API-FOOTBALL · LINEUP WINDOW SYNC"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Modo: ${
      WRITE
        ? "WRITE ⚠️"
        : "DRY RUN"
    }`
  );

  console.log(
    `Rol: ${requestedRole}`
  );

  console.log(
    `Límite por rol: ${LIMIT}`
  );

  console.log(
    `Test pending: ${testPending ? "sí" : "no"}`
  );

  console.log(
    `Test quota: ${testQuota ? "sí" : "no"}`
  );

  const state =
    await loadState();

  const barca =
    findBarcelona(
      state.teams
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

  const processedRoles =
    [];

  for (
    const role
    of roles
  ) {
    const processed =
      await processRole({
        role,
        state,
        barcaId,
      });

    processedRoles.push(
      processed
    );
  }

  const allItems =
    processedRoles.flatMap(
      item =>
        item.preparedItems
    );

  const pending =
    allItems.filter(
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
    allItems.filter(
      item =>
        !item.cached &&
        !item.pending
    );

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

  console.table(
    allItems.map(
      item => ({
        rol:
          item.role,

        equipo:
          item.targetTeamName,

        partido:
          item.fixture.partidoId,

        fecha:
          item.fixture.date,

        encuentro:
          `${item.fixture.homeName} vs ${item.fixture.awayName}`,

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

        formacion:
          item.pending
            ? "N/D"
            : item.formation,

        titulares:
          item.pending
            ? "N/D"
            : item.starters,
      })
    )
  );

  console.log(
    `Entradas seleccionadas: ${allItems.length}`
  );

  console.log(
    `Desde caché: ${cachedMatches}`
  );

  console.log(
    `Nuevas resueltas: ${resolvedNew.length}`
  );

  console.log(
    `Pendientes: ${pending.length}`
  );

  console.log(
    `Pendientes por cuota: ${quotaPending.length}`
  );

  if (
    pending.length >
    0
  ) {
    console.log("");

    console.log(
      "⚠️ LINEUPS PENDIENTES"
    );

    for (
      const item
      of pending
    ) {
      console.log(
        `- [${item.role}] ${item.fixture.date} · ${item.fixture.homeName} vs ${item.fixture.awayName}`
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

  if (!WRITE) {
    console.log("");

    console.log(
      "========================================"
    );

    console.log(
      pending.length >
        0
        ? "DRY RUN TERMINADO ⚠️"
        : "DRY RUN TERMINADO ✅"
    );

    console.log(
      "========================================"
    );

    console.log(
      "No se modificó Supabase."
    );

    if (
      pending.length >
      0
    ) {
      console.log(
        `${pending.length} lineup(s) quedaron pendientes sin abortar la ejecución.`
      );
    }

    if (
      quotaPending.length >
      0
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

  /*
   * Guardamos todo lo que pudo resolverse correctamente.
   *
   * Los históricos omitidos y pendientes por falta de datos NO escriben
   * información parcial.
   */
  for (
    const item
    of resolvedNew
  ) {
    console.log("");

    console.log(
      `💾 Guardando [${item.role}] partido ${item.fixture.partidoId} · ${item.targetTeamName}...`
    );

    await writePreparedLineup(
      item.prepared
    );
  }

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    pending.length >
      0
      ? "LINEUPS SINCRONIZADAS ⚠️"
      : "LINEUPS SINCRONIZADAS ✅"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Entradas desde caché: ${cachedMatches}`
  );

  console.log(
    `Entradas nuevas escritas: ${resolvedNew.length}`
  );

  console.log(
    `Lineups pendientes omitidas: ${pending.length}`
  );

  console.log(
    `Pendientes por cuota: ${quotaPending.length}`
  );

  console.log(
    `Filas actualizadas: ${updatedRows}`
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

  if (
    pending.length >
    0
  ) {
    console.log("");

    console.log(
      "Los lineups pendientes no escribieron datos parciales y podrán reintentarse en una ejecución futura."
    );
  }

  if (
    quotaPending.length >
    0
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
      const secret
      of [
        process.env.API_FOOTBALL_KEY,
        process.env.SUPABASE_SECRET_KEY,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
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

    console.error("");

    console.error(
      JSON.stringify({
        tsdbCalls,
        apiFootballCalls,
        cachedMatches,
        updatedRows,
        apiFootballQuotaExhausted,
      })
    );

    process.exitCode =
      1;
  }
);
