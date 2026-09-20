import { loadEnv } from "./lib/goal-api.mjs";

loadEnv();

const token =
  process.env.SPORTMONKS_API_TOKEN;

if (!token) {
  throw new Error(
    "Falta SPORTMONKS_API_TOKEN en .env.local"
  );
}

const BASE_URL =
  "https://api.sportmonks.com/v3/football";

async function request(
  path
) {
  const url =
    new URL(
      `${BASE_URL}${path}`
    );

  url.searchParams.set(
    "api_token",
    token
  );

  const response =
    await fetch(url);

  const text =
    await response.text();

  let payload;

  try {
    payload =
      JSON.parse(text);
  } catch {
    payload =
      text;
  }

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}\n${text.slice(
        0,
        1500
      )}`
    );
  }

  return payload;
}

try {
  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "SPORTMONKS FOOTBALL ACCESS"
  );

  console.log(
    "========================================"
  );

  /*
   * 1. Ver qué ligas de fútbol
   * tiene habilitadas nuestro token.
   */
  const leaguesResponse =
    await request(
      "/leagues"
    );

  const leagues =
    Array.isArray(
      leaguesResponse?.data
    )
      ? leaguesResponse.data
      : [];

  console.log("");
  console.log(
    "LIGAS DISPONIBLES:"
  );

  console.table(
    leagues.map(
      league => ({
        id:
          league.id,

        nombre:
          league.name,

        activo:
          league.active,
      })
    )
  );

  /*
   * 2. Buscar partidos recientes
   * dentro del acceso disponible.
   *
   * Sportmonks devuelve solamente
   * los fixtures accesibles para
   * nuestra suscripción/token.
   */
  const fixturesResponse =
    await request(
      "/fixtures/between/2026-09-01/2026-09-19"
    );

  const fixtures =
    Array.isArray(
      fixturesResponse?.data
    )
      ? fixturesResponse.data
      : [];

  console.log("");
  console.log(
    "FIXTURES ENCONTRADOS:"
  );

  console.table(
    fixtures
      .slice(
        0,
        30
      )
      .map(
        fixture => ({
          fixtureId:
            fixture.id,

          partido:
            fixture.name,

          fecha:
            fixture.starting_at,

          leagueId:
            fixture.league_id,

          estado:
            fixture.state_id,
        })
      )
  );

  console.log("");

  if (
    fixtures.length > 0
  ) {
    console.log(
      "========================================"
    );

    console.log(
      "TENEMOS ACCESO A FOOTBALL ✅"
    );

    console.log(
      "========================================"
    );

    console.log(
      "Puedes usar uno de los fixtureId de la tabla para la prueba de jugadores."
    );
  } else {
    console.log(
      "El token funciona, pero no encontramos fixtures accesibles en ese rango."
    );
  }

} catch (error) {
  console.error("");
  console.error(
    error instanceof Error
      ? error.message
      : "Error comprobando Sportmonks"
  );

  process.exitCode =
    1;
}