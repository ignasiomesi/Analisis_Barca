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
    "Falta API_FOOTBALL_KEY"
  );
}

const BARCELONA_API_ID =
  529;

const response =
  await fetch(
    `${API_FOOTBALL_BASE}/fixtures?team=${BARCELONA_API_ID}&last=20`,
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

const body =
  await response.json();

const fixtures =
  Array.isArray(
    body?.response
  )
    ? body.response
    : [];

console.log(
  JSON.stringify(
    {
      http:
        response.status,

      results:
        body?.results ??
        fixtures.length,

      errors:
        body?.errors ??
        {},

      remaining:
        response.headers.get(
          "x-ratelimit-requests-remaining"
        ),

      fixtures:
        fixtures.map(
          item => ({
            id:
              item
                ?.fixture
                ?.id ??
              null,

            date:
              item
                ?.fixture
                ?.date ??
              null,

            homeId:
              item
                ?.teams
                ?.home
                ?.id ??
              null,

            home:
              item
                ?.teams
                ?.home
                ?.name ??
              null,

            awayId:
              item
                ?.teams
                ?.away
                ?.id ??
              null,

            away:
              item
                ?.teams
                ?.away
                ?.name ??
              null,

            league:
              item
                ?.league
                ?.name ??
              null,

            status:
              item
                ?.fixture
                ?.status
                ?.short ??
              null,
          })
        ),
    },

    null,
    2
  )
);