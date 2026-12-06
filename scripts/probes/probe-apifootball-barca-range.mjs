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

const FROM =
  "2026-06-27";

const TO =
  "2026-09-20";

console.log(
  "\n========================================"
);

console.log(
  "API-FOOTBALL · BARCELONA DATE RANGE"
);

console.log(
  "========================================"
);

console.log({
  team:
    BARCELONA_ID,

  from:
    FROM,

  to:
    TO,
});

const response =
  await fetch(
`${BASE_URL}/fixtures?team=${BARCELONA_ID}&season=2026&from=${FROM}&to=${TO}`,    {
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

const fixtures =
  Array.isArray(
    body.response
  )
    ? body.response
    : [];

console.log(
  `\nPartidos encontrados: ${fixtures.length}`
);

// Solo terminados
const finished =
  fixtures
    .filter(
      item =>
        [
          "FT",
          "AET",
          "PEN",
        ].includes(
          item.fixture
            ?.status
            ?.short
        )
    )
    .sort(
      (a, b) =>
        new Date(
          b.fixture.date
        ).getTime() -
        new Date(
          a.fixture.date
        ).getTime()
    );

console.log(
  `Partidos terminados: ${finished.length}`
);

console.log(
  "\n========================================"
);

console.log(
  "FIXTURES"
);

console.log(
  "========================================"
);

for (
  const item of
  finished
) {
  console.log({
    fixtureId:
      item.fixture?.id,

    date:
      item.fixture?.date,

    league:
      item.league?.name,

    leagueId:
      item.league?.id,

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

console.log(
  "RESULTADO"
);

console.log(
  "========================================"
);

if (
  finished.length >= 20
) {
  console.log(
    "🔥 TENEMOS LOS 20 PARTIDOS DEL BARCELONA."
  );

  console.log(
    "Podemos construir directamente la ventana del Player Engine."
  );
} else if (
  finished.length > 0
) {
  console.log(
    `✅ Tenemos ${finished.length} partidos del Barcelona.`
  );

  console.log(
    "Podemos ampliar el rango si necesitamos llegar a 20."
  );
} else {
  console.log(
    "⚠️ El plan no devolvió fixtures mediante rango de fechas."
  );
}

console.log(
  "========================================\n"
);