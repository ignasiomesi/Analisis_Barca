const directKey =
  process.env.API_FOOTBALL_KEY ??
  process.env.APISPORTS_KEY ??
  process.env.API_SPORTS_KEY;

const rapidKey =
  process.env.RAPIDAPI_KEY ??
  process.env.X_RAPIDAPI_KEY;

let baseUrl;
let headers;

if (directKey) {
  console.log(
    "🔑 Usando API-Sports directo."
  );

  baseUrl =
    "https://v3.football.api-sports.io";

  headers = {
    "x-apisports-key":
      directKey,
  };
} else if (rapidKey) {
  console.log(
    "🔑 Usando API-Football vía RapidAPI."
  );

  baseUrl =
    "https://api-football-v1.p.rapidapi.com/v3";

  headers = {
    "x-rapidapi-key":
      rapidKey,

    "x-rapidapi-host":
      "api-football-v1.p.rapidapi.com",
  };
} else {
  console.error(
    "❌ No encontré una API key de API-Football en .env.local"
  );

  console.log(
    "Variables esperadas:"
  );

  console.log(
    "API_FOOTBALL_KEY / APISPORTS_KEY / API_SPORTS_KEY / RAPIDAPI_KEY"
  );

  process.exit(1);
}

/*
 * ID obtenido directamente
 * desde TheSportsDB:
 *
 * Barcelona 7-2 Racing Santander
 * 2026-09-16
 */
const FIXTURE_ID =
  1570385;

async function apiGet(
  path
) {
  console.log(
    `\nGET ${path}`
  );

  const response =
    await fetch(
      `${baseUrl}${path}`,
      {
        headers,
      }
    );

  console.log(
    "HTTP:",
    response.status,
    response.statusText
  );

  let body;

  try {
    body =
      await response.json();
  } catch {
    console.error(
      "❌ La respuesta no era JSON."
    );

    return null;
  }

  console.log(
    "API errors:",
    body.errors
  );

  console.log(
    "Results:",
    body.results
  );

  console.log(
    "Requests restantes:",
    response.headers.get(
      "x-ratelimit-requests-remaining"
    ) ??
      response.headers.get(
        "x-ratelimit-remaining"
      ) ??
      "N/D"
  );

  return body;
}

console.log(
  "\n========================================"
);

console.log(
  "API-FOOTBALL · BARCELONA PLAYER STATS"
);

console.log(
  "========================================"
);

console.log(
  "Fixture:",
  FIXTURE_ID
);

// =========================================================
// 1. COMPROBAR FIXTURE
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "1. FIXTURE"
);

console.log(
  "========================================"
);

const fixturePayload =
  await apiGet(
    `/fixtures?id=${FIXTURE_ID}`
  );

const fixture =
  Array.isArray(
    fixturePayload?.response
  )
    ? fixturePayload.response[0]
    : null;

if (fixture) {
  console.log(
    "\n✅ Fixture encontrado:"
  );

  console.log({
    id:
      fixture.fixture
        ?.id,

    date:
      fixture.fixture
        ?.date,

    status:
      fixture.fixture
        ?.status
        ?.short,

    home:
      fixture.teams
        ?.home
        ?.name,

    away:
      fixture.teams
        ?.away
        ?.name,

    score:
      `${fixture.goals?.home ?? "?"}-${fixture.goals?.away ?? "?"}`,
  });

  console.log(
    "\nDatos embebidos:"
  );

  console.log({
    events:
      Array.isArray(
        fixture.events
      )
        ? fixture.events.length
        : "N/D",

    lineups:
      Array.isArray(
        fixture.lineups
      )
        ? fixture.lineups.length
        : "N/D",

    statistics:
      Array.isArray(
        fixture.statistics
      )
        ? fixture.statistics.length
        : "N/D",

    players:
      Array.isArray(
        fixture.players
      )
        ? fixture.players.length
        : "N/D",
  });
}

// =========================================================
// 2. PLAYER STATS
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "2. PLAYER STATS DEL PARTIDO"
);

console.log(
  "========================================"
);

const playersPayload =
  await apiGet(
    `/fixtures/players?fixture=${FIXTURE_ID}`
  );

const teams =
  Array.isArray(
    playersPayload?.response
  )
    ? playersPayload.response
    : [];

console.log(
  `\nEquipos encontrados: ${teams.length}`
);

for (
  const teamData of teams
) {
  console.log(
    "\n----------------------------------------"
  );

  console.log(
    `EQUIPO: ${
      teamData.team
        ?.name ??
      "N/D"
    }`
  );

  const players =
    Array.isArray(
      teamData.players
    )
      ? teamData.players
      : [];

  console.log(
    `Jugadores con estadísticas: ${players.length}`
  );

  for (
    const item of
    players.slice(
      0,
      5
    )
  ) {
    const stat =
      item.statistics?.[0];

    console.log({
      playerId:
        item.player?.id,

      name:
        item.player?.name,

      minutes:
        stat?.games
          ?.minutes,

      position:
        stat?.games
          ?.position,

      rating:
        stat?.games
          ?.rating,

      substitute:
        stat?.games
          ?.substitute,

      shots:
        stat?.shots,

      goals:
        stat?.goals,

      passes:
        stat?.passes,

      tackles:
        stat?.tackles,

      duels:
        stat?.duels,

      dribbles:
        stat?.dribbles,

      fouls:
        stat?.fouls,

      cards:
        stat?.cards,
    });
  }
}

// =========================================================
// RESULTADO
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "RESULTADO DEL PROBE"
);

console.log(
  "========================================"
);

if (
  teams.length > 0 &&
  teams.some(
    team =>
      Array.isArray(
        team.players
      ) &&
      team.players.length >
        0
  )
) {
  console.log(
    "🔥 ¡TENEMOS ESTADÍSTICAS INDIVIDUALES POR PARTIDO!"
  );

  console.log(
    "Este formato sirve directamente para nuestro Player Engine."
  );
} else {
  console.log(
    "⚠️ API-Football no devolvió estadísticas individuales con el acceso actual."
  );
}

console.log(
  "\n========================================"
);

console.log(
  "FIN"
);

console.log(
  "========================================\n"
);