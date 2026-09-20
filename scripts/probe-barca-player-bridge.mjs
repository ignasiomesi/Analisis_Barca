const GOAL_KEY =
  process.env.GOAL_API_KEY;

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

if (!GOAL_KEY) {
  console.error(
    "❌ Falta GOAL_API_KEY"
  );

  process.exit(1);
}

if (!API_FOOTBALL_KEY) {
  console.error(
    "❌ Falta API_FOOTBALL_KEY"
  );

  process.exit(1);
}

const GOAL_BASE =
  "https://api.goal-api.com/v1";

const API_FOOTBALL_BASE =
  "https://v3.football.api-sports.io";

const THESPORTSDB_BASE =
  "https://www.thesportsdb.com/api/v1/json/123";

const BARCA_GOAL_ID =
  "cmr7m55u15efyrx06ndeg0510";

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

/*
 * Variantes de nombres cuando
 * GOAL y TheSportsDB no usan
 * exactamente el mismo nombre.
 */
function teamNameVariants(
  name
) {
  const aliases = {
    "Racing Santander": [
      "Racing Santander",
      "Racing de Santander",
    ],

    "Rayo Vallecano": [
      "Rayo Vallecano",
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
      name =>
        eventName.includes(
          name
        )
    );

  const awayFound =
    awayVariants.some(
      name =>
        eventName.includes(
          name
        )
    );

  return (
    homeFound &&
    awayFound
  );
}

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
      `GOAL ${response.status}`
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

  return {
    body,

    remaining:
      response.headers.get(
        "x-ratelimit-requests-remaining"
      ),
  };
}

// =========================================================
// HEADER
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "BARCELONA · PLAYER DATA BRIDGE"
);

console.log(
  "GOAL → TheSportsDB → API-Football"
);

console.log(
  "========================================"
);

// =========================================================
// 1. GOAL
// =========================================================

console.log(
  "\n1. Buscando últimos partidos del Barcelona..."
);

const goalPayload =
  await goalGet(
    `/teams/${BARCA_GOAL_ID}/results?limit=5`
  );

const fixtures =
  Array.isArray(
    goalPayload?.data
  )
    ? goalPayload.data
    : [];

console.log(
  `Partidos GOAL: ${fixtures.length}`
);

if (
  fixtures.length === 0
) {
  console.error(
    "❌ GOAL no devolvió partidos."
  );

  process.exit(1);
}

// =========================================================
// 2. BRIDGE
// =========================================================

const results = [];

for (
  const fixture of fixtures
) {
  console.log(
    "\n========================================"
  );

  console.log(
    `${fixture.matchDate} · ${fixture.homeTeamName} vs ${fixture.awayTeamName}`
  );

  console.log(
    "========================================"
  );

  // -------------------------------------------------------
  // THESPORTSDB · SEARCH EVENT
  // -------------------------------------------------------

  const searchNames =
    sportsDbNameVariants(
      fixture.homeTeamName,
      fixture.awayTeamName
    );

  console.log(
    "\n🔎 TheSportsDB:"
  );

  console.log(
    searchNames
  );

  let events = [];

  for (
    const searchName of
    searchNames
  ) {
    console.log(
      `Probando: ${searchName}`
    );

    const search =
      await sportsDbGet(
        `searchevents.php?e=${encodeURIComponent(
          searchName
        )}&d=${fixture.matchDate}`
      );

    if (
      Array.isArray(
        search?.event
      )
    ) {
      events =
        search.event;
    } else if (
      Array.isArray(
        search?.events
      )
    ) {
      events =
        search.events;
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

  /*
   * Intentamos encontrar el evento
   * correcto en vez de asumir que
   * siempre será events[0].
   */
  const tsdbEvent =
    events.find(
      event =>
        eventMatchesFixture(
          event,
          fixture
        )
    ) ??
    events[0] ??
    null;

  if (!tsdbEvent) {
    console.log(
      "⚠️ TheSportsDB no encontró el partido."
    );

    results.push({
      date:
        fixture.matchDate,

      match:
        `${fixture.homeTeamName} vs ${fixture.awayTeamName}`,

      tsdb:
        false,

      apiFootballId:
        null,

      playerStats:
        false,

      totalPlayers:
        0,
    });

    await sleep(
      2200
    );

    continue;
  }

  console.log(
    "✅ Evento encontrado:"
  );

  console.log({
    idEvent:
      tsdbEvent.idEvent,

    event:
      tsdbEvent.strEvent,

    date:
      tsdbEvent.dateEvent,
  });

  // -------------------------------------------------------
  // THESPORTSDB · EVENT STATS
  // -------------------------------------------------------

  await sleep(
    2200
  );

  const eventStats =
    await sportsDbGet(
      `lookupeventstats.php?id=${tsdbEvent.idEvent}`
    );

  const statRows =
    Array.isArray(
      eventStats?.eventstats
    )
      ? eventStats.eventstats
      : [];

  const apiFootballId =
    statRows.find(
      row =>
        row.idApiFootball
    )?.idApiFootball ??
    null;

  if (!apiFootballId) {
    console.log(
      "⚠️ No encontramos idApiFootball."
    );

    results.push({
      date:
        fixture.matchDate,

      match:
        `${fixture.homeTeamName} vs ${fixture.awayTeamName}`,

      tsdb:
        true,

      apiFootballId:
        null,

      playerStats:
        false,

      totalPlayers:
        0,
    });

    await sleep(
      2200
    );

    continue;
  }

  console.log(
    "🔥 idApiFootball:",
    apiFootballId
  );

  // -------------------------------------------------------
  // API-FOOTBALL · PLAYER STATS
  // -------------------------------------------------------

  const {
    body:
      playersPayload,
    remaining,
  } =
    await apiFootballGet(
      `/fixtures/players?fixture=${apiFootballId}`
    );

  const teams =
    Array.isArray(
      playersPayload?.response
    )
      ? playersPayload.response
      : [];

  console.log(
    "API-Football errors:",
    playersPayload.errors
  );

  console.log(
    "Equipos:",
    teams.length
  );

  console.log(
    "Requests restantes:",
    remaining ??
      "N/D"
  );

  let totalPlayers =
    0;

  for (
    const teamData of
    teams
  ) {
    const players =
      Array.isArray(
        teamData.players
      )
        ? teamData.players
        : [];

    totalPlayers +=
      players.length;

    const played =
      players.filter(
        item =>
          Number(
            item.statistics
              ?.[0]
              ?.games
              ?.minutes ??
            0
          ) > 0
      );

    console.log({
      team:
        teamData.team
          ?.name,

      players:
        players.length,

      withMinutes:
        played.length,
    });
  }

  results.push({
    date:
      fixture.matchDate,

    match:
      `${fixture.homeTeamName} vs ${fixture.awayTeamName}`,

    tsdb:
      true,

    apiFootballId,

    playerStats:
      totalPlayers > 0,

    totalPlayers,
  });

  /*
   * TheSportsDB permite 30 requests/min.
   * Dejamos margen entre peticiones.
   */
  await sleep(
    2200
  );
}

// =========================================================
// RESUMEN
// =========================================================

console.log(
  "\n\n========================================"
);

console.log(
  "RESUMEN DEL PUENTE"
);

console.log(
  "========================================"
);

for (
  const result of results
) {
  console.log({
    date:
      result.date,

    match:
      result.match,

    thesportsdb:
      result.tsdb
        ? "✅"
        : "❌",

    apiFootballId:
      result.apiFootballId ??
      "N/D",

    playerStats:
      result.playerStats
        ? "✅"
        : "❌",

    players:
      result.totalPlayers ??
      0,
  });
}

const successful =
  results.filter(
    result =>
      result.playerStats
  ).length;

console.log(
  "\n========================================"
);

console.log(
  `Partidos con player stats: ${successful}/${results.length}`
);

if (
  successful ===
  results.length
) {
  console.log(
    "🔥🔥 PUENTE COMPLETO."
  );

  console.log(
    "Todos los partidos probados tienen estadísticas individuales."
  );

  console.log(
    "Ya podemos pasar al normalizador real y al Player Engine."
  );
} else if (
  successful >= 3
) {
  console.log(
    "🔥 PUENTE VIABLE."
  );

  console.log(
    "Podemos construir las ventanas 5/10/20 del Barcelona."
  );
} else if (
  successful > 0
) {
  console.log(
    "⚠️ El puente funciona parcialmente."
  );
} else {
  console.log(
    "❌ Este puente no consiguió estadísticas suficientes."
  );
}

console.log(
  "========================================\n"
);