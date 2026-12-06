/**
 * Versión histórica (`simulation-v1.1`) conservada por compatibilidad con tests y snapshots previos.
 * La versión activa en producción es `simulation-v1.2` (`match-simulator-v1-2.ts`).
 */
import type {
  getStatisticalAnalysis,
} from "@/lib/statistical-engine";

type Analysis = Awaited<
  ReturnType<typeof getStatisticalAnalysis>
>;

type TeamAnalysis =
  Analysis["barcelona"];

type Window =
  TeamAnalysis["overall"]["windows"][5];

type Metric =
  Window["metrics"]["goalsForAverage"];

type Signal = {
  metric: Metric;
  weight: number;
};

const MODEL_VERSION =
  "simulation-v1.1";

/*
 * IMPORTANTE:
 *
 * Conservamos la semilla original
 * de simulation-v1 para los goles.
 *
 * Así agregar córners y amarillas
 * no altera arbitrariamente las
 * 10.000 simulaciones de marcador.
 */
const GOAL_SEED_VERSION =
  "simulation-v1";

const CORNER_SEED_VERSION =
  "corners-v1";

const YELLOW_CARD_SEED_VERSION =
  "yellow-cards-v1";

const DEFAULT_ITERATIONS =
  10_000;

function round(
  value: number,
  digits = 2
) {
  const factor =
    10 ** digits;

  return (
    Math.round(
      value * factor
    ) / factor
  );
}

function clamp(
  value: number,
  min: number,
  max: number
) {
  return Math.min(
    max,
    Math.max(
      min,
      value
    )
  );
}

function sampleFactor(
  quality: string
) {
  switch (quality) {
    case "strong":
      return 1;

    case "moderate":
      return 0.85;

    case "low":
      return 0.65;

    case "very_low":
      return 0.4;

    default:
      return 0;
  }
}

function coverageFactor(
  reliability: string
) {
  switch (reliability) {
    case "sufficient_coverage":
      return 1;

    case "low_coverage":
      return 0.65;

    default:
      return 0;
  }
}

function combineSignals(
  signals: Signal[]
) {
  let weightedValue = 0;
  let totalWeight = 0;

  for (
    const {
      metric,
      weight,
    } of signals
  ) {
    if (
      metric.value === null
    ) {
      continue;
    }

    const adjustedWeight =
      weight *
      sampleFactor(
        metric.sampleQuality
      ) *
      coverageFactor(
        metric.reliability
      );

    if (
      adjustedWeight <= 0
    ) {
      continue;
    }

    weightedValue +=
      metric.value *
      adjustedWeight;

    totalWeight +=
      adjustedWeight;
  }

  if (
    totalWeight === 0
  ) {
    return null;
  }

  return (
    weightedValue /
    totalWeight
  );
}

/*
 * Pesos V1:
 *
 * últimos 5        40%
 * últimos 10       20%
 * últimos 20       15%
 * contexto 20      25%
 */
function weightedTeamMetric(
  team: TeamAnalysis,
  getMetric: (
    window: Window
  ) => Metric
) {
  return combineSignals([
    {
      metric:
        getMetric(
          team.overall
            .windows[5]
        ),
      weight: 0.4,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[10]
        ),
      weight: 0.2,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[20]
        ),
      weight: 0.15,
    },

    {
      metric:
        getMetric(
          team.contextual
            .windows[20]
        ),
      weight: 0.25,
    },
  ]);
}

/* =========================================================
   GOLES
   ========================================================= */

function attackStrength(
  team: TeamAnalysis
) {
  return weightedTeamMetric(
    team,
    window =>
      window.metrics
        .goalsForAverage
  );
}

function defensiveWeakness(
  team: TeamAnalysis
) {
  return weightedTeamMetric(
    team,
    window =>
      window.metrics
        .goalsAgainstAverage
  );
}

function goalLambda(
  team: TeamAnalysis,
  opponent: TeamAnalysis
) {
  const attack =
    attackStrength(team);

  const opponentDefense =
    defensiveWeakness(
      opponent
    );

  if (
    attack === null ||
    opponentDefense === null
  ) {
    throw new Error(
      "Datos insuficientes para simular goles"
    );
  }

  /*
   * V1:
   *
   * 50% producción ofensiva propia
   * 50% goles concedidos por rival
   */
  const lambda =
    attack * 0.5 +
    opponentDefense * 0.5;

  return clamp(
    lambda,
    0.1,
    5.5
  );
}

/* =========================================================
   CÓRNERS
   ========================================================= */

/*
 * En V1.1 todavía no almacenamos de forma
 * separada córners concedidos por el rival.
 *
 * Por eso este baseline utiliza únicamente
 * la producción reciente del propio equipo.
 *
 * En una versión posterior podremos combinar:
 *
 * córners propios
 * +
 * córners concedidos por rival.
 */
function cornerLambda(
  team: TeamAnalysis
) {
  const value =
    weightedTeamMetric(
      team,
      window =>
        window.metrics
          .cornersAverage
    );

  if (
    value === null
  ) {
    return null;
  }

  return clamp(
    value,
    0,
    15
  );
}

/* =========================================================
   AMARILLAS
   ========================================================= */

function yellowCardLambda(
  team: TeamAnalysis
) {
  const value =
    weightedTeamMetric(
      team,
      window =>
        window.metrics
          .yellowCardsAverage
    );

  if (
    value === null
  ) {
    return null;
  }

  return clamp(
    value,
    0,
    10
  );
}

/* =========================================================
   RANDOM DETERMINÍSTICO
   ========================================================= */

function hashSeed(
  value: string
) {
  let hash =
    2166136261;

  for (
    let i = 0;
    i < value.length;
    i++
  ) {
    hash ^=
      value.charCodeAt(i);

    hash =
      Math.imul(
        hash,
        16777619
      );
  }

  return hash >>> 0;
}

function mulberry32(
  seed: number
) {
  let state =
    seed >>> 0;

  return () => {
    state +=
      0x6d2b79f5;

    let t = state;

    t =
      Math.imul(
        t ^ (t >>> 15),
        t | 1
      );

    t ^=
      t +
      Math.imul(
        t ^ (t >>> 7),
        t | 61
      );

    return (
      (
        t ^
        (t >>> 14)
      ) >>>
      0
    ) /
      4294967296;
  };
}

/* =========================================================
   POISSON
   ========================================================= */

function poisson(
  lambda: number,
  random: () => number
) {
  if (
    lambda <= 0
  ) {
    return 0;
  }

  const limit =
    Math.exp(
      -lambda
    );

  let product = 1;
  let count = 0;

  do {
    count++;

    product *=
      random();
  } while (
    product > limit
  );

  return count - 1;
}

function percentage(
  count: number,
  total: number
) {
  return round(
    (
      count /
      total
    ) * 100
  );
}

/* =========================================================
   SIMULADOR
   ========================================================= */

export function simulateMatch(
  analysis: Analysis,
  requestedIterations =
    DEFAULT_ITERATIONS
) {
  const iterations =
    Math.floor(
      clamp(
        requestedIterations,
        1_000,
        100_000
      )
    );

  const homeIsBarcelona =
    analysis.nextMatch
      .home.id ===
    analysis.barcelona
      .team.id;

  const homeTeam =
    homeIsBarcelona
      ? analysis.barcelona
      : analysis.rival;

  const awayTeam =
    homeIsBarcelona
      ? analysis.rival
      : analysis.barcelona;

  /* -------------------------
     PARÁMETROS
     ------------------------- */

  const homeGoalLambda =
    goalLambda(
      homeTeam,
      awayTeam
    );

  const awayGoalLambda =
    goalLambda(
      awayTeam,
      homeTeam
    );

  const homeCornerLambda =
    cornerLambda(
      homeTeam
    );

  const awayCornerLambda =
    cornerLambda(
      awayTeam
    );

  const homeYellowCardLambda =
    yellowCardLambda(
      homeTeam
    );

  const awayYellowCardLambda =
    yellowCardLambda(
      awayTeam
    );

  /* -------------------------
     SEMILLAS
     ------------------------- */

  /*
   * Esta fórmula es exactamente
   * compatible con simulation-v1.
   */
  const goalSeed =
    hashSeed(
      [
        GOAL_SEED_VERSION,
        analysis.nextMatch.id,
        analysis.nextMatch.date,
        homeGoalLambda.toFixed(6),
        awayGoalLambda.toFixed(6),
      ].join("|")
    );

  const cornerSeed =
    hashSeed(
      [
        CORNER_SEED_VERSION,
        analysis.nextMatch.id,
        analysis.nextMatch.date,
        homeCornerLambda
          ?.toFixed(6) ??
          "null",
        awayCornerLambda
          ?.toFixed(6) ??
          "null",
      ].join("|")
    );

  const yellowCardSeed =
    hashSeed(
      [
        YELLOW_CARD_SEED_VERSION,
        analysis.nextMatch.id,
        analysis.nextMatch.date,
        homeYellowCardLambda
          ?.toFixed(6) ??
          "null",
        awayYellowCardLambda
          ?.toFixed(6) ??
          "null",
      ].join("|")
    );

  const goalRandom =
    mulberry32(
      goalSeed
    );

  const cornerRandom =
    mulberry32(
      cornerSeed
    );

  const yellowCardRandom =
    mulberry32(
      yellowCardSeed
    );

  /* -------------------------
     CONTADORES
     ------------------------- */

  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;

  let totalHomeGoals = 0;
  let totalAwayGoals = 0;

  let totalHomeCorners = 0;
  let totalAwayCorners = 0;

  let totalHomeYellowCards = 0;
  let totalAwayYellowCards = 0;

  const scorelines =
    new Map<string, number>();

  const totalGoals =
    new Map<string, number>([
      ["0", 0],
      ["1", 0],
      ["2", 0],
      ["3", 0],
      ["4", 0],
      ["5+", 0],
    ]);

  const totalCorners =
    new Map<string, number>([
      ["0-5", 0],
      ["6-8", 0],
      ["9-11", 0],
      ["12-14", 0],
      ["15+", 0],
    ]);

  const totalYellowCards =
    new Map<string, number>([
      ["0-2", 0],
      ["3-4", 0],
      ["5-6", 0],
      ["7-8", 0],
      ["9+", 0],
    ]);

  const examples: {
    simulation: number;

    homeGoals: number;
    awayGoals: number;

    homeCorners:
      number | null;

    awayCorners:
      number | null;

    homeYellowCards:
      number | null;

    awayYellowCards:
      number | null;
  }[] = [];

  /* =========================================================
     MONTE CARLO
     ========================================================= */

  for (
    let i = 0;
    i < iterations;
    i++
  ) {
    /* -------------------------
       GOLES
       ------------------------- */

    const homeGoals =
      poisson(
        homeGoalLambda,
        goalRandom
      );

    const awayGoals =
      poisson(
        awayGoalLambda,
        goalRandom
      );

    totalHomeGoals +=
      homeGoals;

    totalAwayGoals +=
      awayGoals;

    if (
      homeGoals >
      awayGoals
    ) {
      homeWins++;
    } else if (
      homeGoals <
      awayGoals
    ) {
      awayWins++;
    } else {
      draws++;
    }

    const scoreKey =
      `${homeGoals}-${awayGoals}`;

    scorelines.set(
      scoreKey,
      (
        scorelines.get(
          scoreKey
        ) ?? 0
      ) + 1
    );

    const goals =
      homeGoals +
      awayGoals;

    const goalKey =
      goals >= 5
        ? "5+"
        : String(goals);

    totalGoals.set(
      goalKey,
      (
        totalGoals.get(
          goalKey
        ) ?? 0
      ) + 1
    );

    /* -------------------------
       CÓRNERS
       ------------------------- */

    const homeCorners =
      homeCornerLambda === null
        ? null
        : poisson(
            homeCornerLambda,
            cornerRandom
          );

    const awayCorners =
      awayCornerLambda === null
        ? null
        : poisson(
            awayCornerLambda,
            cornerRandom
          );

    if (
      homeCorners !== null
    ) {
      totalHomeCorners +=
        homeCorners;
    }

    if (
      awayCorners !== null
    ) {
      totalAwayCorners +=
        awayCorners;
    }

    if (
      homeCorners !== null &&
      awayCorners !== null
    ) {
      const corners =
        homeCorners +
        awayCorners;

      let cornerKey:
        | "0-5"
        | "6-8"
        | "9-11"
        | "12-14"
        | "15+";

      if (
        corners <= 5
      ) {
        cornerKey =
          "0-5";
      } else if (
        corners <= 8
      ) {
        cornerKey =
          "6-8";
      } else if (
        corners <= 11
      ) {
        cornerKey =
          "9-11";
      } else if (
        corners <= 14
      ) {
        cornerKey =
          "12-14";
      } else {
        cornerKey =
          "15+";
      }

      totalCorners.set(
        cornerKey,
        (
          totalCorners.get(
            cornerKey
          ) ?? 0
        ) + 1
      );
    }

    /* -------------------------
       AMARILLAS
       ------------------------- */

    const homeYellowCards =
      homeYellowCardLambda === null
        ? null
        : poisson(
            homeYellowCardLambda,
            yellowCardRandom
          );

    const awayYellowCards =
      awayYellowCardLambda === null
        ? null
        : poisson(
            awayYellowCardLambda,
            yellowCardRandom
          );

    if (
      homeYellowCards !== null
    ) {
      totalHomeYellowCards +=
        homeYellowCards;
    }

    if (
      awayYellowCards !== null
    ) {
      totalAwayYellowCards +=
        awayYellowCards;
    }

    if (
      homeYellowCards !== null &&
      awayYellowCards !== null
    ) {
      const yellows =
        homeYellowCards +
        awayYellowCards;

      let yellowKey:
        | "0-2"
        | "3-4"
        | "5-6"
        | "7-8"
        | "9+";

      if (
        yellows <= 2
      ) {
        yellowKey =
          "0-2";
      } else if (
        yellows <= 4
      ) {
        yellowKey =
          "3-4";
      } else if (
        yellows <= 6
      ) {
        yellowKey =
          "5-6";
      } else if (
        yellows <= 8
      ) {
        yellowKey =
          "7-8";
      } else {
        yellowKey =
          "9+";
      }

      totalYellowCards.set(
        yellowKey,
        (
          totalYellowCards.get(
            yellowKey
          ) ?? 0
        ) + 1
      );
    }

    /* -------------------------
       EJEMPLOS VISUALES
       ------------------------- */

    if (
      examples.length <
      10
    ) {
      examples.push({
        simulation:
          i + 1,

        homeGoals,
        awayGoals,

        homeCorners,
        awayCorners,

        homeYellowCards,
        awayYellowCards,
      });
    }
  }

  /* =========================================================
     RESULTADOS DERIVADOS
     ========================================================= */

  const mostCommonScorelines =
    [
      ...scorelines.entries(),
    ]
      .map(
        ([
          score,
          count,
        ]) => ({
          score,
          count,

          probabilityPct:
            percentage(
              count,
              iterations
            ),
        })
      )
      .sort(
        (a, b) =>
          b.count -
          a.count
      )
      .slice(
        0,
        8
      );

  const goalDistribution =
    [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5+",
    ].map(
      goals => {
        const count =
          totalGoals.get(
            goals
          ) ?? 0;

        return {
          goals,
          count,

          probabilityPct:
            percentage(
              count,
              iterations
            ),
        };
      }
    );

  const cornerDistribution =
    homeCornerLambda === null ||
    awayCornerLambda === null
      ? null
      : [
          "0-5",
          "6-8",
          "9-11",
          "12-14",
          "15+",
        ].map(
          corners => {
            const count =
              totalCorners.get(
                corners
              ) ?? 0;

            return {
              corners,
              count,

              probabilityPct:
                percentage(
                  count,
                  iterations
                ),
            };
          }
        );

  const yellowCardDistribution =
    homeYellowCardLambda === null ||
    awayYellowCardLambda === null
      ? null
      : [
          "0-2",
          "3-4",
          "5-6",
          "7-8",
          "9+",
        ].map(
          cards => {
            const count =
              totalYellowCards.get(
                cards
              ) ?? 0;

            return {
              cards,
              count,

              probabilityPct:
                percentage(
                  count,
                  iterations
                ),
            };
          }
        );

  /* =========================================================
     SALIDA
     ========================================================= */

  return {
    version:
      MODEL_VERSION,

    iterations,

    /*
     * Dejamos seed por compatibilidad
     * con simulation-v1.
     */
    seed:
      goalSeed,

    seeds: {
      goals:
        goalSeed,

      corners:
        cornerSeed,

      yellowCards:
        yellowCardSeed,
    },

    match: {
      id:
        analysis
          .nextMatch.id,

      date:
        analysis
          .nextMatch.date,

      competition:
        analysis
          .nextMatch
          .competition,

      home:
        analysis
          .nextMatch.home,

      away:
        analysis
          .nextMatch.away,
    },

    parameters: {
      homeGoalLambda:
        round(
          homeGoalLambda,
          3
        ),

      awayGoalLambda:
        round(
          awayGoalLambda,
          3
        ),

      homeCornerLambda:
        homeCornerLambda === null
          ? null
          : round(
              homeCornerLambda,
              3
            ),

      awayCornerLambda:
        awayCornerLambda === null
          ? null
          : round(
              awayCornerLambda,
              3
            ),

      homeYellowCardLambda:
        homeYellowCardLambda === null
          ? null
          : round(
              homeYellowCardLambda,
              3
            ),

      awayYellowCardLambda:
        awayYellowCardLambda === null
          ? null
          : round(
              awayYellowCardLambda,
              3
            ),
    },

    outcomes: {
      homeWin: {
        count:
          homeWins,

        probabilityPct:
          percentage(
            homeWins,
            iterations
          ),
      },

      draw: {
        count:
          draws,

        probabilityPct:
          percentage(
            draws,
            iterations
          ),
      },

      awayWin: {
        count:
          awayWins,

        probabilityPct:
          percentage(
            awayWins,
            iterations
          ),
      },
    },

    expectedGoals: {
      home:
        round(
          totalHomeGoals /
            iterations,
          2
        ),

      away:
        round(
          totalAwayGoals /
            iterations,
          2
        ),

      /*
       * Sumamos los valores ya redondeados
       * para que visualmente siempre coincidan.
       */
      total:
        round(
          round(
            totalHomeGoals /
              iterations,
            2
          ) +
            round(
              totalAwayGoals /
                iterations,
              2
            ),
          2
        ),
    },

    expectedCorners: {
      home:
        homeCornerLambda === null
          ? null
          : round(
              totalHomeCorners /
                iterations,
              2
            ),

      away:
        awayCornerLambda === null
          ? null
          : round(
              totalAwayCorners /
                iterations,
              2
            ),

      total:
        homeCornerLambda === null ||
        awayCornerLambda === null
          ? null
          : round(
              (
                totalHomeCorners +
                totalAwayCorners
              ) /
                iterations,
              2
            ),
    },

    expectedYellowCards: {
      home:
        homeYellowCardLambda === null
          ? null
          : round(
              totalHomeYellowCards /
                iterations,
              2
            ),

      away:
        awayYellowCardLambda === null
          ? null
          : round(
              totalAwayYellowCards /
                iterations,
              2
            ),

      total:
        homeYellowCardLambda === null ||
        awayYellowCardLambda === null
          ? null
          : round(
              (
                totalHomeYellowCards +
                totalAwayYellowCards
              ) /
                iterations,
              2
            ),
    },

    mostCommonScorelines,

    goalDistribution,

    cornerDistribution,

    yellowCardDistribution,

    examples,

    methodology: {
      model:
        "independent_poisson_monte_carlo",

      version:
        MODEL_VERSION,

      iterations,

      goals: {
        model:
          "poisson",

        attackAndOpponentDefense:
          true,
      },

      corners: {
        model:
          "poisson",

        ownTeamHistoryOnly:
          true,

        opponentCornersConceded:
          false,
      },

      yellowCards: {
        model:
          "poisson",

        ownTeamHistoryOnly:
          true,
      },

      weighting: {
        overall5:
          0.4,

        overall10:
          0.2,

        overall20:
          0.15,

        contextual20:
          0.25,
      },

      sampleAdjusted:
        true,

      coverageAdjusted:
        true,

      deterministic:
        true,

      note:
        "Estimación estadística descriptiva basada en datos históricos; no garantiza el resultado real.",
    },
  };
}

export type MatchSimulation =
  ReturnType<
    typeof simulateMatch
  >;