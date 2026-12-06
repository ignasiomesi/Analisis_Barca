import {
  loadEnv,
} from "../lib/goal-api.mjs";

loadEnv();

const API_FOOTBALL_KEY =
  process.env.API_FOOTBALL_KEY;

if (!API_FOOTBALL_KEY) {
  throw new Error(
    "Falta API_FOOTBALL_KEY en .env.local"
  );
}

const FIXTURE_ID =
  "1570400";

const BASE =
  "https://v3.football.api-sports.io";

try {
  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "API-FOOTBALL · LINEUP ROLE PROBE"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Fixture: ${FIXTURE_ID}`
  );

  const response =
    await fetch(
      `${BASE}/fixtures/lineups?fixture=${FIXTURE_ID}`,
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
      `HTTP ${response.status}`
    );
  }

  if (
    body?.errors &&
    Object.keys(
      body.errors
    ).length > 0
  ) {
    throw new Error(
      JSON.stringify(
        body.errors
      )
    );
  }

  const teams =
    Array.isArray(
      body?.response
    )
      ? body.response
      : [];

  console.log(
    `Equipos recibidos: ${teams.length}`
  );

  for (
    const teamData
    of teams
  ) {
    console.log("");
    console.log(
      "----------------------------------------"
    );

    console.log(
      teamData?.team?.name ??
      "Equipo desconocido"
    );

    console.log(
      `Formación: ${
        teamData?.formation ??
        "N/D"
      }`
    );

    console.log("");
    console.log(
      "TITULARES"
    );

    const startXI =
      Array.isArray(
        teamData?.startXI
      )
        ? teamData.startXI
        : [];

    console.table(
      startXI.map(
        item => ({
          id:
            item?.player?.id,

          jugador:
            item?.player?.name,

          pos:
            item?.player?.pos,

          grid:
            item?.player?.grid,
        })
      )
    );

    console.log("");
    console.log(
      "SUPLENTES"
    );

    const substitutes =
      Array.isArray(
        teamData?.substitutes
      )
        ? teamData.substitutes
        : [];

    console.table(
      substitutes.map(
        item => ({
          id:
            item?.player?.id,

          jugador:
            item?.player?.name,

          pos:
            item?.player?.pos,

          grid:
            item?.player?.grid,
        })
      )
    );
  }

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PROBE TERMINADO ✅"
  );

  console.log(
    "========================================"
  );

  const remaining =
    response.headers.get(
      "x-ratelimit-requests-remaining"
    );

  if (remaining) {
    console.log(
      `Requests restantes: ${remaining}`
    );
  }

} catch (error) {
  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode = 1;
}