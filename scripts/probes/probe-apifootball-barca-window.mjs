const apiKey =
  process.env.API_FOOTBALL_KEY;

if (!apiKey) {
  console.error(
    "❌ Falta API_FOOTBALL_KEY"
  );

  process.exit(1);
}

const BASE_URL =
  "https://v3.football.api-sports.io";

const BARCELONA_ID = 529;

console.log(
  "\n========================================"
);

console.log(
  "API-FOOTBALL · BARCELONA WINDOW"
);

console.log(
  "========================================"
);

console.log(
  "Team ID:",
  BARCELONA_ID
);

const response =
  await fetch(
    `${BASE_URL}/fixtures?team=${BARCELONA_ID}&last=20`,
    {
      headers: {
        "x-apisports-key":
          apiKey,
      },
    }
  );

const body =
  await response.json();

console.log(
  "\nHTTP:",
  response.status,
  response.statusText
);

console.log(
  "Errors:",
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
  ) ?? "N/D"
);

const fixtures =
  Array.isArray(
    body.response
  )
    ? body.response
    : [];

console.log(
  `\nPartidos encontrados: ${fixtures.length}`
);

for (
  const item of fixtures
) {
  console.log({
    fixtureId:
      item.fixture?.id,

    date:
      item.fixture?.date,

    status:
      item.fixture
        ?.status
        ?.short,

    league:
      item.league
        ?.name,

    leagueId:
      item.league
        ?.id,

    home:
      item.teams
        ?.home
        ?.name,

    away:
      item.teams
        ?.away
        ?.name,

    score:
      `${
        item.goals
          ?.home ?? "?"
      }-${
        item.goals
          ?.away ?? "?"
      }`,
  });
}

console.log(
  "\n========================================"
);

if (
  fixtures.length >= 5
) {
  console.log(
    "🔥 TENEMOS VENTANA HISTÓRICA DEL BARCELONA"
  );

  console.log(
    "Ya podemos alimentar Player Engine con partidos reales."
  );
} else if (
  fixtures.length > 0
) {
  console.log(
    "⚠️ Hay fixtures, pero la ventana disponible es pequeña."
  );
} else {
  console.log(
    "⚠️ La consulta por equipo no está disponible con el acceso actual."
  );
}

console.log(
  "========================================\n"
);