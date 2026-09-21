import type {
  getStatisticalAnalysis,
} from "@/lib/statistical-engine";

import {
  simulateMatch,
} from "./match-simulator";

// =========================================================
// TIPOS
// =========================================================

type Analysis = Awaited<
  ReturnType<
    typeof getStatisticalAnalysis
  >
>;

type TeamAnalysis =
  Analysis["barcelona"];

type Window =
  TeamAnalysis[
    "overall"
  ]["windows"][5];

type Metric =
  Window[
    "metrics"
  ]["goalsForAverage"];

type Signal = {
  metric:
    Metric;

  weight:
    number;
};

// =========================================================
// CONFIG
// =========================================================

export const RECENCY_POISSON_VERSION =
  "recency-poisson-v1";

const DEFAULT_ITERATIONS =
  10_000;

const GOAL_SEED_VERSION =
  "recency-poisson-v1";

/*
 * Este modelo conserva Poisson independiente,
 * pero da mucha más importancia a la actividad
 * reciente.
 */
const WEIGHTS = {
  overall5:
    0.55,

  overall10:
    0.25,

  overall20:
    0.1,

  contextual20:
    0.1,
} as const;

// =========================================================
// HELPERS
// =========================================================

function round(
  value:
    number,
  digits =
    2
) {
  const factor =
    10 **
    digits;

  return (
    Math.round(
      value *
      factor
    ) /
    factor
  );
}

function clamp(
  value:
    number,
  min:
    number,
  max:
    number
) {
  return Math.min(
    max,
    Math.max(
      min,
      value
    )
  );
}

function percentage(
  count:
    number,
  total:
    number
) {
  if (
    total <=
    0
  ) {
    return 0;
  }

  return round(
    (
      count /
      total
    ) *
      100
  );
}

// =========================================================
// CALIDAD DE MUESTRA
// =========================================================

function sampleFactor(
  quality:
    string
) {
  switch (
    quality
  ) {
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
  reliability:
    string
) {
  switch (
    reliability
  ) {
    case "sufficient_coverage":
      return 1;

    case "low_coverage":
      return 0.65;

    default:
      return 0;
  }
}

// =========================================================
// COMBINAR SEÑALES
// =========================================================

function combineSignals(
  signals:
    Signal[]
) {
  let weightedValue =
    0;

  let totalWeight =
    0;

  for (
    const {
      metric,
      weight,
    }
    of signals
  ) {
    if (
      metric.value ===
      null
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
      adjustedWeight <=
      0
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
    totalWeight ===
    0
  ) {
    return null;
  }

  return (
    weightedValue /
    totalWeight
  );
}

// =========================================================
// PONDERACIÓN RECIENTE
// =========================================================

function recencyTeamMetric(
  team:
    TeamAnalysis,
  getMetric:
    (
      window:
        Window
    ) =>
      Metric
) {
  return combineSignals([
    {
      metric:
        getMetric(
          team.overall
            .windows[5]
        ),

      weight:
        WEIGHTS
          .overall5,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[10]
        ),

      weight:
        WEIGHTS
          .overall10,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[20]
        ),

      weight:
        WEIGHTS
          .overall20,
    },

    {
      metric:
        getMetric(
          team.contextual
            .windows[20]
        ),

      weight:
        WEIGHTS
          .contextual20,
    },
  ]);
}

// =========================================================
// ATAQUE
// =========================================================

function attackStrength(
  team:
    TeamAnalysis
) {
  return recencyTeamMetric(
    team,
    window =>
      window.metrics
        .goalsForAverage
  );
}

// =========================================================
// DEBILIDAD DEFENSIVA
// =========================================================

function defensiveWeakness(
  team:
    TeamAnalysis
) {
  return recencyTeamMetric(
    team,
    window =>
      window.metrics
        .goalsAgainstAverage
  );
}

// =========================================================
// LAMBDA
// =========================================================

function goalLambda(
  team:
    TeamAnalysis,
  opponent:
    TeamAnalysis
) {
  const attack =
    attackStrength(
      team
    );

  const opponentDefense =
    defensiveWeakness(
      opponent
    );

  if (
    attack ===
      null ||
    opponentDefense ===
      null
  ) {
    throw new Error(
      "Datos insuficientes para calcular Recency Poisson."
    );
  }

  /*
   * Mantenemos la misma combinación del
   * baseline para aislar el efecto de
   * la ponderación temporal:
   *
   * 50% ataque propio
   * 50% defensa rival
   */
  const lambda =
    attack *
      0.5 +
    opponentDefense *
      0.5;

  return clamp(
    lambda,
    0.1,
    5.5
  );
}

// =========================================================
// RANDOM DETERMINÍSTICO
// =========================================================

function hashSeed(
  value:
    string
) {
  let hash =
    2166136261;

  for (
    let i = 0;
    i <
    value.length;
    i++
  ) {
    hash ^=
      value.charCodeAt(
        i
      );

    hash =
      Math.imul(
        hash,
        16777619
      );
  }

  return (
    hash >>>
    0
  );
}

function mulberry32(
  seed:
    number
) {
  let state =
    seed >>>
    0;

  return () => {
    state +=
      0x6d2b79f5;

    let t =
      state;

    t =
      Math.imul(
        t ^
          (
            t >>>
            15
          ),
        t |
          1
      );

    t ^=
      t +
      Math.imul(
        t ^
          (
            t >>>
            7
          ),
        t |
          61
      );

    return (
      (
        t ^
          (
            t >>>
            14
          )
      ) >>>
      0
    ) /
      4294967296;
  };
}

// =========================================================
// POISSON
// =========================================================

function poisson(
  lambda:
    number,
  random:
    () =>
      number
) {
  if (
    lambda <=
    0
  ) {
    return 0;
  }

  const limit =
    Math.exp(
      -lambda
    );

  let product =
    1;

  let count =
    0;

  do {
    count +=
      1;

    product *=
      random();
  } while (
    product >
    limit
  );

  return (
    count -
    1
  );
}

// =========================================================
// SIMULADOR
// =========================================================

export function simulateMatchRecencyPoisson(
  analysis:
    Analysis,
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

  /*
   * Reutilizamos V1.1 para conservar:
   *
   * - córners
   * - tarjetas
   * - estructura de salida
   *
   * Los goles se vuelven a calcular con
   * los pesos de este modelo.
   */
  const base =
    simulateMatch(
      analysis,
      iterations
    );

  const homeIsBarcelona =
    analysis
      .nextMatch
      .home
      .id ===
    analysis
      .barcelona
      .team
      .id;

  const homeTeam =
    homeIsBarcelona
      ? analysis.barcelona
      : analysis.rival;

  const awayTeam =
    homeIsBarcelona
      ? analysis.rival
      : analysis.barcelona;

  // =======================================================
  // PARÁMETROS
  // =======================================================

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

  // =======================================================
  // SEED
  // =======================================================

  const goalSeed =
    hashSeed(
      [
        GOAL_SEED_VERSION,

        analysis
          .nextMatch
          .id,

        analysis
          .nextMatch
          .date,

        homeGoalLambda.toFixed(
          6
        ),

        awayGoalLambda.toFixed(
          6
        ),

        WEIGHTS
          .overall5
          .toFixed(
            4
          ),

        WEIGHTS
          .overall10
          .toFixed(
            4
          ),

        WEIGHTS
          .overall20
          .toFixed(
            4
          ),

        WEIGHTS
          .contextual20
          .toFixed(
            4
          ),
      ].join(
        "|"
      )
    );

  const random =
    mulberry32(
      goalSeed
    );

  // =======================================================
  // CONTADORES
  // =======================================================

  let homeWins =
    0;

  let draws =
    0;

  let awayWins =
    0;

  let totalHomeGoals =
    0;

  let totalAwayGoals =
    0;

  const scorelines =
    new Map<
      string,
      number
    >();

  const totalGoals =
    new Map<
      string,
      number
    >([
      [
        "0",
        0,
      ],

      [
        "1",
        0,
      ],

      [
        "2",
        0,
      ],

      [
        "3",
        0,
      ],

      [
        "4",
        0,
      ],

      [
        "5+",
        0,
      ],
    ]);

  const exampleScores: {
    homeGoals:
      number;

    awayGoals:
      number;
  }[] =
    [];

  // =======================================================
  // MONTE CARLO
  // =======================================================

  for (
    let i = 0;
    i <
    iterations;
    i++
  ) {
    const homeGoals =
      poisson(
        homeGoalLambda,
        random
      );

    const awayGoals =
      poisson(
        awayGoalLambda,
        random
      );

    totalHomeGoals +=
      homeGoals;

    totalAwayGoals +=
      awayGoals;

    if (
      homeGoals >
      awayGoals
    ) {
      homeWins +=
        1;
    } else if (
      homeGoals <
      awayGoals
    ) {
      awayWins +=
        1;
    } else {
      draws +=
        1;
    }

    const scoreKey =
      `${homeGoals}-${awayGoals}`;

    scorelines.set(
      scoreKey,
      (
        scorelines.get(
          scoreKey
        ) ??
        0
      ) +
        1
    );

    const goals =
      homeGoals +
      awayGoals;

    const goalKey =
      goals >=
      5
        ? "5+"
        : String(
            goals
          );

    totalGoals.set(
      goalKey,
      (
        totalGoals.get(
          goalKey
        ) ??
        0
      ) +
        1
    );

    if (
      exampleScores.length <
      10
    ) {
      exampleScores.push({
        homeGoals,

        awayGoals,
      });
    }
  }

  // =======================================================
  // MARCADORES MÁS COMUNES
  // =======================================================

  const mostCommonScorelines =
    [
      ...scorelines
        .entries(),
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
        (
          a,
          b
        ) =>
          b.count -
          a.count
      )
      .slice(
        0,
        8
      );

  // =======================================================
  // DISTRIBUCIÓN DE GOLES
  // =======================================================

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
          ) ??
          0;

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

  // =======================================================
  // EJEMPLOS
  // =======================================================

  const examples =
    base.examples.map(
      (
        example,
        index
      ) => {
        const score =
          exampleScores[
            index
          ];

        return {
          ...example,

          homeGoals:
            score
              ?.homeGoals ??
            example.homeGoals,

          awayGoals:
            score
              ?.awayGoals ??
            example.awayGoals,
        };
      }
    );

  // =======================================================
  // GOLES ESPERADOS
  // =======================================================

  const expectedHomeGoals =
    round(
      totalHomeGoals /
        iterations,
      2
    );

  const expectedAwayGoals =
    round(
      totalAwayGoals /
        iterations,
      2
    );

  // =======================================================
  // OUTPUT
  // =======================================================

  return {
    ...base,

    version:
      RECENCY_POISSON_VERSION,

    baseVersion:
      base.version,

    iterations,

    seed:
      goalSeed,

    seeds: {
      ...base.seeds,

      goals:
        goalSeed,
    },

    parameters: {
      ...base.parameters,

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

      recencyWeights: {
        ...WEIGHTS,
      },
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
        expectedHomeGoals,

      away:
        expectedAwayGoals,

      total:
        round(
          expectedHomeGoals +
            expectedAwayGoals,
          2
        ),
    },

    mostCommonScorelines,

    goalDistribution,

    examples,

    methodology: {
      ...base.methodology,

      model:
        "recency_weighted_independent_poisson",

      version:
        RECENCY_POISSON_VERSION,

      goals: {
        model:
          "poisson",

        attackAndOpponentDefense:
          true,

        recencyWeighted:
          true,

        attackWeight:
          0.5,

        opponentDefenseWeight:
          0.5,
      },

      weighting: {
        ...WEIGHTS,
      },

      sampleAdjusted:
        true,

      coverageAdjusted:
        true,

      deterministic:
        true,

      note:
        "Recency Poisson V1 conserva la estructura del modelo base y el mismo equilibrio entre ataque propio y defensa rival, pero aumenta deliberadamente el peso de los últimos 5 y 10 partidos para medir si una mayor sensibilidad a la forma reciente mejora el desempeño histórico.",
    },
  };
}

export type RecencyPoissonSimulation =
  ReturnType<
    typeof simulateMatchRecencyPoisson
  >;