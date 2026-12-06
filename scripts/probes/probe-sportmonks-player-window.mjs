import { loadEnv } from "../lib/goal-api.mjs";

import {
  normalizeSportmonksPlayerStats,
} from "../lib/sportmonks-player-normalizer.mjs";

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

// =========================================================
// CONFIGURACIÓN
// =========================================================

function getArg(name) {
  const prefix = `--${name}=`;

  const argument =
    process.argv.find(
      value =>
        value.startsWith(prefix)
    );

  if (!argument) {
    return null;
  }

  return argument.slice(
    prefix.length
  );
}

/*
 * Celtic = 53.
 *
 * Lo usamos como laboratorio porque
 * está disponible en nuestro plan actual.
 *
 * Después podremos cambiar esto por Barça
 * sin modificar el motor.
 */
const teamId =
  String(
    getArg("team-id") ??
    process.env.SPORTMONKS_TEAM_ID ??
    "83"
  );

const MAX_MATCHES = 20;

const LOOKBACK_DAYS =
  Number(
    process.env
      .SPORTMONKS_WINDOW_DAYS ??
    450
  );

// =========================================================
// FECHAS
// =========================================================

function dateOnly(date) {
  return date
    .toISOString()
    .slice(0, 10);
}

const endDate =
  new Date();

const startDate =
  new Date(
    endDate.getTime() -
    LOOKBACK_DAYS *
      24 *
      60 *
      60 *
      1000
  );

const start =
  dateOnly(startDate);

const end =
  dateOnly(endDate);

// =========================================================
// SPORTMONKS STATS
// =========================================================

function normalizeValue(data) {
  if (
    data === null ||
    data === undefined
  ) {
    return null;
  }

  if (
    typeof data === "number" ||
    typeof data === "string" ||
    typeof data === "boolean"
  ) {
    return data;
  }

  if (
    typeof data === "object" &&
    "value" in data
  ) {
    return data.value;
  }

  return data;
}

function playerStats(details = []) {
  const stats = {};

  for (
    const detail
    of details
  ) {
    const code =
      detail?.type?.code ??
      detail?.type
        ?.developer_name ??
      `type_${
        detail?.type_id ??
        "unknown"
      }`;

    stats[code] =
      normalizeValue(
        detail?.data
      );
  }

  return stats;
}

// =========================================================
// PETICIÓN DE VENTANA
// =========================================================

async function requestPage(
  page
) {
  const url =
    new URL(
      `${BASE_URL}/fixtures/between/${start}/${end}/${teamId}`
    );

  url.searchParams.set(
    "api_token",
    token
  );

  url.searchParams.set(
    "order",
    "desc"
  );

  url.searchParams.set(
    "per_page",
    "50"
  );

  url.searchParams.set(
    "page",
    String(page)
  );

  /*
   * Pedimos directamente los jugadores
   * y sus estadísticas dentro del fixture.
   *
   * Esto evita tener que hacer:
   *
   * 1 llamada lista fixtures
   * +
   * 20 llamadas fixture individual
   */
  url.searchParams.set(
    "include",
    [
      "lineups.player",
      "lineups.details.type",
      "lineups.detailedposition",
    ].join(";")
  );

  const response =
    await fetch(url);

  if (!response.ok) {
    const body =
      await response.text();

    throw new Error(
      [
        `Sportmonks HTTP ${response.status}`,
        body.slice(0, 1500),
      ].join("\n")
    );
  }

  return response.json();
}

// =========================================================
// SABER SI EL PARTIDO TERMINÓ
// =========================================================

function isFinishedFixture(
  fixture
) {
  /*
   * En las respuestas actuales que hemos
   * validado, state_id 5 corresponde a
   * partidos terminados.
   *
   * result_info sirve como comprobación
   * secundaria.
   */
  return (
    fixture?.state_id === 5 ||
    Boolean(
      fixture?.result_info
    )
  );
}

// =========================================================
// OBTENER LOS ÚLTIMOS 20 TERMINADOS
// =========================================================

async function loadRecentFixtures() {
  const collected = [];

  let page = 1;

  /*
   * Seguridad para no paginar
   * indefinidamente.
   */
  const MAX_PAGES = 5;

  while (
    page <= MAX_PAGES &&
    collected.length <
      MAX_MATCHES
  ) {
    const payload =
      await requestPage(page);

    const fixtures =
      Array.isArray(
        payload?.data
      )
        ? payload.data
        : [];

    for (
      const fixture
      of fixtures
    ) {
      if (
        !isFinishedFixture(
          fixture
        )
      ) {
        continue;
      }

      if (
        collected.some(
          item =>
            item.id ===
            fixture.id
        )
      ) {
        continue;
      }

      collected.push(
        fixture
      );

      if (
        collected.length >=
        MAX_MATCHES
      ) {
        break;
      }
    }

    const hasMore =
      Boolean(
        payload
          ?.pagination
          ?.has_more
      );

    if (!hasMore) {
      break;
    }

    page += 1;
  }

  return collected
    .sort(
      (a, b) =>
        new Date(
          b.starting_at
        ).getTime() -
        new Date(
          a.starting_at
        ).getTime()
    )
    .slice(
      0,
      MAX_MATCHES
    );
}

// =========================================================
// EXTRAER JUGADORES DEL EQUIPO
// =========================================================

function extractTeamPlayers(
  fixture
) {
  const lineups =
    Array.isArray(
      fixture.lineups
    )
      ? fixture.lineups
      : [];

  return lineups
    .filter(
      lineup =>
        String(
          lineup.team_id
        ) === teamId
    )
    .filter(
      lineup =>
        lineup.player_id !==
          null &&
        lineup.player_id !==
          undefined
    )
    .map(
      lineup => {
        const rawStats =
          playerStats(
            lineup.details
          );

        const normalized =
          normalizeSportmonksPlayerStats(
            rawStats
          );

        const player =
          lineup.player ?? {};

        return {
          playerId:
            String(
              lineup.player_id
            ),

          name:
            player.display_name ??
            player.common_name ??
            lineup.player_name ??
            `Jugador ${lineup.player_id}`,

          position:
            lineup
              ?.detailedposition
              ?.name ??
            null,

          jersey:
            lineup.jersey_number ??
            null,

          lineupTypeId:
            lineup.type_id ??
            null,

          formationField:
            lineup
              .formation_field ??
            null,

          stats:
            normalized,
        };
      }
    );
}

// =========================================================
// ACUMULADOR
// =========================================================

function createPlayerAccumulator(
  player
) {
  return {
    playerId:
      player.playerId,

    name:
      player.name,

    position:
      player.position,

    squadEntries: 0,

    appearances: 0,

    minutes: 0,

    ratings: {
      total: 0,
      minutes: 0,
    },

    metrics: {},
  };
}

// =========================================================
// MÉTRICAS
// =========================================================

const METRICS = {
  goles:
    "goles",

  asistencias:
    "asistencias",

  tiros:
    "tiros",

  tiros_arco:
    "tiros_arco",

  pases:
    "pases",

  pases_correctos:
    "pases_correctos",

  pases_clave:
    "pases_clave",

  ocasiones:
    "ocasiones_creadas",

  toques:
    "toques",

  perdidas:
    "posesion_perdida",

  duelos:
    "duelos",

  duelos_ganados:
    "duelos_ganados",

  tackles:
    "tackles",

  intercepciones:
    "intercepciones",

  recuperaciones:
    "recuperaciones",

  despejes:
    "despejes",

  amarillas:
    "amarillas",

  atajadas:
    "atajadas",
};

function ensureMetric(
  accumulator,
  metric
) {
  if (
    !accumulator
      .metrics[metric]
  ) {
    accumulator
      .metrics[metric] = {
        total: 0,

        knownMatches: 0,

        exposureMinutes: 0,
      };
  }

  return accumulator
    .metrics[metric];
}

// =========================================================
// AGREGAR PARTIDO
// =========================================================

function addPlayerMatch(
  accumulator,
  player
) {
  accumulator.squadEntries +=
    1;

  if (
    !accumulator.position &&
    player.position
  ) {
    accumulator.position =
      player.position;
  }

  const minutes =
    Number.isFinite(
      player.stats.minutos
    )
      ? player.stats.minutos
      : null;

  /*
   * Entrar en lineup no significa
   * necesariamente haber jugado.
   */
  if (
    minutes === null ||
    minutes <= 0
  ) {
    return;
  }

  accumulator.appearances +=
    1;

  accumulator.minutes +=
    minutes;

  // Rating ponderado por minutos.
  if (
    player.stats.rating !==
      null &&
    Number.isFinite(
      player.stats.rating
    )
  ) {
    accumulator
      .ratings
      .total +=
      player.stats.rating *
      minutes;

    accumulator
      .ratings
      .minutes +=
      minutes;
  }

  for (
    const metric
    of Object.values(
      METRICS
    )
  ) {
    const value =
      player.stats[metric];

    /*
     * Muy importante:
     *
     * null NO se convierte en 0.
     */
    if (
      value === null ||
      value === undefined ||
      !Number.isFinite(value)
    ) {
      continue;
    }

    const target =
      ensureMetric(
        accumulator,
        metric
      );

    target.total +=
      value;

    target.knownMatches +=
      1;

    /*
     * Para calcular por90 usamos
     * solamente minutos de partidos
     * donde ESA métrica existe.
     */
    target.exposureMinutes +=
      minutes;
  }
}

// =========================================================
// HELPERS DE RESULTADOS
// =========================================================

function metricData(
  player,
  metric
) {
  return (
    player
      ?.metrics
      ?.[metric] ??
    {
      total: 0,
      knownMatches: 0,
      exposureMinutes: 0,
    }
  );
}

function per90(
  player,
  metric
) {
  const data =
    metricData(
      player,
      metric
    );

  if (
    data.exposureMinutes <= 0
  ) {
    return null;
  }

  return (
    data.total /
    data.exposureMinutes
  ) * 90;
}

function coverage(
  player,
  metric
) {
  const data =
    metricData(
      player,
      metric
    );

  if (
    player.appearances <= 0
  ) {
    return null;
  }

  return (
    data.knownMatches /
    player.appearances
  ) * 100;
}

function weightedRating(
  player
) {
  if (
    player.ratings.minutes <=
    0
  ) {
    return null;
  }

  return (
    player.ratings.total /
    player.ratings.minutes
  );
}

// =========================================================
// RATIOS
// =========================================================

function ratio(
  player,
  numerator,
  denominator
) {
  const numeratorData =
    metricData(
      player,
      numerator
    );

  const denominatorData =
    metricData(
      player,
      denominator
    );

  if (
    denominatorData.total <=
    0
  ) {
    return null;
  }

  return (
    numeratorData.total /
    denominatorData.total
  ) * 100;
}

// =========================================================
// FORMATO CONSOLA
// =========================================================

function round(
  value,
  digits = 2
) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return null;
  }

  const factor =
    10 ** digits;

  return (
    Math.round(
      value * factor
    ) / factor
  );
}

function rateWithCoverage(
  player,
  metric
) {
  const rate =
    per90(
      player,
      metric
    );

  const cov =
    coverage(
      player,
      metric
    );

  if (
    rate === null
  ) {
    return "N/D";
  }

  return `${round(
    rate,
    2
  )} (${round(
    cov,
    0
  )}%)`;
}

// =========================================================
// ANALIZAR UNA VENTANA
// =========================================================

function analyzeWindow(
  fixtures
) {
  const players =
    new Map();

  for (
    const fixture
    of fixtures
  ) {
    const fixturePlayers =
      extractTeamPlayers(
        fixture
      );

    for (
      const player
      of fixturePlayers
    ) {
      if (
        !players.has(
          player.playerId
        )
      ) {
        players.set(
          player.playerId,
          createPlayerAccumulator(
            player
          )
        );
      }

      addPlayerMatch(
        players.get(
          player.playerId
        ),
        player
      );
    }
  }

  return [
    ...players.values(),
  ].sort(
    (a, b) =>
      b.minutes -
      a.minutes
  );
}

// =========================================================
// TABLA DE VENTANA
// =========================================================

function printWindow(
  label,
  fixtures
) {
  const analysis =
    analyzeWindow(
      fixtures
    );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    `VENTANA ${label}`
  );

  console.log(
    "========================================"
  );

  console.log(
    `Partidos: ${fixtures.length}`
  );

  console.log("");

  console.table(
    analysis
      .slice(
        0,
        25
      )
      .map(
        player => ({
          jugador:
            player.name,

          posicion:
            player.position ??
            "N/D",

          convocado:
            player.squadEntries,

          apar:
            player.appearances,

          min:
            player.minutes,

          rating:
            round(
              weightedRating(
                player
              )
            ),

          "pases/90":
            rateWithCoverage(
              player,
              "pases"
            ),

          "% pase":
            round(
              ratio(
                player,
                "pases_correctos",
                "pases"
              ),
              1
            ),

          "tiros/90":
            rateWithCoverage(
              player,
              "tiros"
            ),

          "claves/90":
            rateWithCoverage(
              player,
              "pases_clave"
            ),

          "duelos/90":
            rateWithCoverage(
              player,
              "duelos"
            ),

          "% duelos":
            round(
              ratio(
                player,
                "duelos_ganados",
                "duelos"
              ),
              1
            ),

          "recup/90":
            rateWithCoverage(
              player,
              "recuperaciones"
            ),
        })
      )
  );

  return analysis;
}

// =========================================================
// MAIN
// =========================================================

try {
  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "SPORTMONKS · PLAYER WINDOW"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Team ID: ${teamId}`
  );

  console.log(
    `Rango: ${start} → ${end}`
  );

  console.log(
    `Buscando hasta ${MAX_MATCHES} partidos terminados...`
  );

  const fixtures =
    await loadRecentFixtures();

  console.log("");

  console.log(
    `Partidos encontrados: ${fixtures.length}`
  );

  if (
    fixtures.length === 0
  ) {
    throw new Error(
      "No encontramos partidos terminados para este equipo."
    );
  }

  console.log("");
  console.log(
    "========== PARTIDOS =========="
  );

  console.table(
    fixtures.map(
      (
        fixture,
        index
      ) => ({
        numero:
          index + 1,

        fixtureId:
          fixture.id,

        fecha:
          fixture.starting_at,

        partido:
          fixture.name,

        liga:
          fixture.league_id,

        estado:
          fixture.state_id,
      })
    )
  );

  /*
   * fixtures ya viene:
   *
   * 0 = más reciente
   * 19 = más antiguo
   */
  const last5 =
    fixtures.slice(
      0,
      5
    );

  const last10 =
    fixtures.slice(
      0,
      10
    );

  const last20 =
    fixtures.slice(
      0,
      20
    );

  printWindow(
    "ÚLTIMOS 5",
    last5
  );

  printWindow(
    "ÚLTIMOS 10",
    last10
  );

  printWindow(
    "ÚLTIMOS 20",
    last20
  );

  console.log("");
  console.log(
    "========================================"
  );

  console.log(
    "PRUEBA TERMINADA ✅"
  );

  console.log(
    "========================================"
  );

  console.log(
    "No se guardó nada en Supabase."
  );

  console.log("");
  console.log(
    "Formato de métricas por90:"
  );

  console.log(
    "valor (cobertura)"
  );

  console.log(
    "Ejemplo: 1.45 (80%)"
  );

  console.log(
    "significa 1.45 por 90 minutos con datos presentes en el 80% de sus apariciones."
  );

} catch (error) {
  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode = 1;
}