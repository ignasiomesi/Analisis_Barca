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

/*
 * Fixture que utilizamos porque fue justamente
 * donde apareció el comportamiento extraño:
 *
 * Elche vs Getafe
 * API-Football fixture: 1391182
 */
const FIXTURE_ID =
  "1391182";

async function main() {
  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "API-FOOTBALL · RATE LIMIT PROBE"
  );
  console.log(
    "========================================"
  );
  console.log("");

  const url =
    `${API_FOOTBALL_BASE}/fixtures/lineups?fixture=${FIXTURE_ID}`;

  const response =
    await fetch(
      url,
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

  let body = null;

  try {
    body =
      await response.json();
  } catch {
    body =
      null;
  }

  const dailyLimit =
    response.headers.get(
      "x-ratelimit-requests-limit"
    );

  const dailyRemaining =
    response.headers.get(
      "x-ratelimit-requests-remaining"
    );

  const minuteLimit =
    response.headers.get(
      "x-ratelimit-limit"
    );

  const minuteRemaining =
    response.headers.get(
      "x-ratelimit-remaining"
    );

  console.log(
    `HTTP: ${response.status}`
  );

  console.log("");
  console.log(
    "CUOTA DIARIA"
  );
  console.log(
    `Límite: ${dailyLimit ?? "N/D"}`
  );
  console.log(
    `Restantes: ${dailyRemaining ?? "N/D"}`
  );

  console.log("");
  console.log(
    "LÍMITE POR MINUTO"
  );
  console.log(
    `Límite: ${minuteLimit ?? "N/D"}`
  );
  console.log(
    `Restantes: ${minuteRemaining ?? "N/D"}`
  );

  console.log("");
  console.log(
    "RESPUESTA API"
  );

  console.log(
    `Results: ${
      Number.isFinite(
        Number(
          body?.results
        )
      )
        ? body.results
        : "N/D"
    }`
  );

  console.log(
    `Errors: ${
      body?.errors
        ? JSON.stringify(
            body.errors,
            null,
            2
          )
        : "N/D"
    }`
  );

  const responseRows =
    Array.isArray(
      body?.response
    )
      ? body.response
      : [];

  console.log(
    `Elementos response: ${responseRows.length}`
  );

  if (
    responseRows.length >
    0
  ) {
    console.log(
      "✅ La API entregó datos."
    );
  } else {
    console.log(
      "⚠️ La API no entregó datos."
    );
  }

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "FIN DEL DIAGNÓSTICO"
  );
  console.log(
    "========================================"
  );
}

main().catch(
  error => {
    console.error("");
    console.error(
      "❌ ERROR"
    );

    console.error(
      error instanceof Error
        ? error.message
        : String(error)
    );

    process.exitCode =
      1;
  }
);