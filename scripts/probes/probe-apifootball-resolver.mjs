import {
  loadEnv,
} from "../lib/goal-api.mjs";

loadEnv();

const API_FOOTBALL_BASE =
  "https://v3.football.api-sports.io";

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

if (!API_FOOTBALL_KEY) {
  throw new Error(
    "Falta API_FOOTBALL_KEY en .env.local"
  );
}

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(name) {
  const prefix =
    `--${name}=`;

  const value =
    process.argv.find(
      item =>
        item.startsWith(
          prefix
        )
    );

  return value
    ? value.slice(
        prefix.length
      )
    : null;
}

/*
 * Defaults para nuestra prueba actual.
 *
 * Barcelona API-Football: 529
 * Fecha conocida reciente: 2026-09-19
 */
const TEAM =
  getArg("team") ??
  "529";

const DATE =
  getArg("date") ??
  "2026-09-19";

const SEASON =
  getArg("season") ??
  "2026";

function sleep(ms) {
  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
}

// =========================================================
// REQUEST
// =========================================================

async function request(
  label,
  path
) {
  console.log("");
  console.log(
    "========================================"
  );
  console.log(label);
  console.log(
    "========================================"
  );

  console.log(
    `GET ${path}`
  );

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
    body = null;
  }

  const remaining =
    response.headers.get(
      "x-ratelimit-requests-remaining"
    );

  const fixtures =
    Array.isArray(
      body?.response
    )
      ? body.response.map(
          item => ({
            fixtureId:
              item?.fixture?.id ??
              null,

            date:
              item?.fixture?.date ??
              null,

            status:
              item?.fixture
                ?.status
                ?.short ??
              null,

            league:
              item?.league?.name ??
              null,

            season:
              item?.league?.season ??
              null,

            home:
              item?.teams
                ?.home
                ?.name ??
              null,

            away:
              item?.teams
                ?.away
                ?.name ??
              null,
          })
        )
      : [];

  const result = {
    label,

    http:
      response.status,

    results:
      body?.results ??
      fixtures.length,

    errors:
      body?.errors ??
      null,

    remaining,

    fixtures:
      fixtures.slice(
        0,
        20
      ),
  };

  console.log(
    JSON.stringify(
      result,
      null,
      2
    )
  );

  return result;
}

// =========================================================
// MAIN
// =========================================================

async function main() {
  console.log("");
  console.log(
    "API-FOOTBALL · RESOLVER CAPABILITY PROBE"
  );

  console.log(
    JSON.stringify(
      {
        team:
          TEAM,

        date:
          DATE,

        season:
          SEASON,
      },
      null,
      2
    )
  );

  const results = [];

  // -------------------------------------------------------
  // 1. EQUIPO + FECHA EXACTA
  // -------------------------------------------------------

  results.push(
    await request(
      "1 · TEAM + DATE",
      `/fixtures?team=${encodeURIComponent(
        TEAM
      )}&date=${encodeURIComponent(
        DATE
      )}`
    )
  );

  await sleep(
    1500
  );

  // -------------------------------------------------------
  // 2. EQUIPO + RANGO DE UN DÍA
  // -------------------------------------------------------

  results.push(
    await request(
      "2 · TEAM + FROM/TO",
      `/fixtures?team=${encodeURIComponent(
        TEAM
      )}&from=${encodeURIComponent(
        DATE
      )}&to=${encodeURIComponent(
        DATE
      )}`
    )
  );

  await sleep(
    1500
  );

  // -------------------------------------------------------
  // 3. EQUIPO + TEMPORADA
  // -------------------------------------------------------

  results.push(
    await request(
      "3 · TEAM + SEASON",
      `/fixtures?team=${encodeURIComponent(
        TEAM
      )}&season=${encodeURIComponent(
        SEASON
      )}`
    )
  );

  await sleep(
    1500
  );

  // -------------------------------------------------------
  // 4. SOLO FECHA
  // -------------------------------------------------------

  results.push(
    await request(
      "4 · DATE ONLY",
      `/fixtures?date=${encodeURIComponent(
        DATE
      )}`
    )
  );

  // =======================================================
  // RESUMEN
  // =======================================================

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "RESUMEN DE CAPACIDADES"
  );
  console.log(
    "========================================"
  );

  console.table(
    results.map(
      result => ({
        prueba:
          result.label,

        http:
          result.http,

        resultados:
          result.results,

        errorPlan:
          result.errors?.plan ??
          "",

        usable:
          result.http === 200 &&
          result.results > 0
            ? "✅"
            : "❌",
      })
    )
  );
}

main().catch(
  error => {
    let message =
      error instanceof Error
        ? error.message
        : String(error);

    if (
      API_FOOTBALL_KEY
    ) {
      message =
        message.replaceAll(
          API_FOOTBALL_KEY,
          "[REDACTED]"
        );
    }

    console.error("");
    console.error(
      "PROBE ABORTADO"
    );
    console.error(
      message
    );

    process.exitCode = 1;
  }
);