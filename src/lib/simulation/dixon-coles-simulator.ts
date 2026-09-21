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

type ScoreProbability = {
  homeGoals:
    number;

  awayGoals:
    number;

  probability:
    number;
};

// =========================================================
// CONFIG
// =========================================================

export const DIXON_COLES_VERSION =
  "dixon-coles-v1";

const DEFAULT_ITERATIONS =
  10_000;

/*
 * Primera versión:
 *
 * rho todavía NO está calibrado mediante
 * backtesting histórico.
 *
 * Lo dejamos explícito para poder medirlo
 * posteriormente sin esconder supuestos.
 */
const DEFAULT_RHO =
  -0.08;

/*
 * La matriz analítica considera marcadores
 * entre 0 y 15 goles por equipo.
 *
 * Después se normaliza la probabilidad
 * contenida en la matriz.
 */
const MAX_MATRIX_GOALS =
  15;

const GOAL_SEED_VERSION =
  "dixon-coles-v1";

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
// MÉTRICAS 5 / 10 / 20
// =========================================================

/*
 * Mismos pesos utilizados por
 * simulation-v1.1.
 *
 * Esto es deliberado:
 *
 * queremos comparar la distribución
 * estadística, no cambiar al mismo
 * tiempo los datos de entrada.
 */
function weightedTeamMetric(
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
        0.4,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[10]
        ),

      weight:
        0.2,
    },

    {
      metric:
        getMetric(
          team.overall
            .windows[20]
        ),

      weight:
        0.15,
    },

    {
      metric:
        getMetric(
          team.contextual
            .windows[20]
        ),

      weight:
        0.25,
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
  return weightedTeamMetric(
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
  return weightedTeamMetric(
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
      "Datos insuficientes para calcular Dixon-Coles."
    );
  }

  /*
   * Conservamos el baseline:
   *
   * 50% ataque propio
   * 50% goles concedidos rival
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
// POISSON PMF
// =========================================================

function poissonProbabilities(
  lambda:
    number,
  maximum:
    number
) {
  const probabilities:
    number[] =
    [];

  probabilities.push(
    Math.exp(
      -lambda
    )
  );

  for (
    let goals = 1;
    goals <=
    maximum;
    goals++
  ) {
    const previous =
      probabilities[
        goals -
        1
      ] ??
      0;

    probabilities.push(
      previous *
        lambda /
        goals
    );
  }

  return probabilities;
}

// =========================================================
// CORRECCIÓN DIXON-COLES
// =========================================================

function dixonColesTau(
  homeGoals:
    number,
  awayGoals:
    number,
  homeLambda:
    number,
  awayLambda:
    number,
  rho:
    number
) {
  /*
   * Corrección clásica para los
   * cuatro resultados de baja
   * anotación:
   *
   * 0-0
   * 0-1
   * 1-0
   * 1-1
   */

  if (
    homeGoals ===
      0 &&
    awayGoals ===
      0
  ) {
    return (
      1 -
      homeLambda *
        awayLambda *
        rho
    );
  }

  if (
    homeGoals ===
      0 &&
    awayGoals ===
      1
  ) {
    return (
      1 +
      homeLambda *
        rho
    );
  }

  if (
    homeGoals ===
      1 &&
    awayGoals ===
      0
  ) {
    return (
      1 +
      awayLambda *
        rho
    );
  }

  if (
    homeGoals ===
      1 &&
    awayGoals ===
      1
  ) {
    return (
      1 -
      rho
    );
  }

  return 1;
}

// =========================================================
// MATRIZ DIXON-COLES
// =========================================================

function buildScoreMatrix({
  homeLambda,
  awayLambda,
  rho,
}: {
  homeLambda:
    number;

  awayLambda:
    number;

  rho:
    number;
}) {
  const homePoisson =
    poissonProbabilities(
      homeLambda,
      MAX_MATRIX_GOALS
    );

  const awayPoisson =
    poissonProbabilities(
      awayLambda,
      MAX_MATRIX_GOALS
    );

  const raw:
    ScoreProbability[] =
    [];

  let totalProbability =
    0;

  for (
    let homeGoals = 0;
    homeGoals <=
    MAX_MATRIX_GOALS;
    homeGoals++
  ) {
    for (
      let awayGoals = 0;
      awayGoals <=
      MAX_MATRIX_GOALS;
      awayGoals++
    ) {
      const poissonProbability =
        (
          homePoisson[
            homeGoals
          ] ??
          0
        ) *
        (
          awayPoisson[
            awayGoals
          ] ??
          0
        );

      const tau =
        dixonColesTau(
          homeGoals,
          awayGoals,
          homeLambda,
          awayLambda,
          rho
        );

      /*
       * Protección conservadora ante
       * parámetros que pudieran producir
       * tau negativo.
       */
      const probability =
        Math.max(
          0,
          poissonProbability *
            tau
        );

      raw.push({
        homeGoals,

        awayGoals,

        probability,
      });

      totalProbability +=
        probability;
    }
  }

  if (
    totalProbability <=
    0
  ) {
    throw new Error(
      "La matriz Dixon-Coles no contiene probabilidad válida."
    );
  }

  /*
   * Como truncamos en 15 goles,
   * normalizamos nuevamente.
   */
  return raw.map(
    item => ({
      ...item,

      probability:
        item.probability /
        totalProbability,
    })
  );
}

// =========================================================
// MUESTREO DE MARCADOR
// =========================================================

function sampleScore(
  matrix:
    ScoreProbability[],
  random:
    () =>
      number
) {
  const target =
    random();

  let cumulative =
    0;

  for (
    const item
    of matrix
  ) {
    cumulative +=
      item.probability;

    if (
      target <=
      cumulative
    ) {
      return {
        homeGoals:
          item.homeGoals,

        awayGoals:
          item.awayGoals,
      };
    }
  }

  const fallback =
    matrix[
      matrix.length -
        1
    ];

  return {
    homeGoals:
      fallback
        ?.homeGoals ??
      0,

    awayGoals:
      fallback
        ?.awayGoals ??
      0,
  };
}

// =========================================================
// SIMULADOR
// =========================================================

export function simulateMatchDixonColes(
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
   * Reutilizamos V1.1 para:
   *
   * - córners
   * - amarillas
   * - formato común
   *
   * Sus goles NO se utilizan como
   * resultado Dixon-Coles.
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

  /*
   * V1 inicial.
   *
   * Se calibrará posteriormente usando
   * únicamente información histórica
   * disponible antes de cada partido.
   */
  const rho =
    DEFAULT_RHO;

  const matrix =
    buildScoreMatrix({
      homeLambda:
        homeGoalLambda,

      awayLambda:
        awayGoalLambda,

      rho,
    });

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

        rho.toFixed(
          6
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
    const {
      homeGoals,
      awayGoals,
    } =
      sampleScore(
        matrix,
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
  // MARCADORES MÁS FRECUENTES
  // =======================================================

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
  // DISTRIBUCIÓN TOTAL DE GOLES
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

  /*
   * Conservamos los córners y tarjetas
   * de los ejemplos de simulation-v1.1,
   * pero sustituimos únicamente el
   * marcador por la simulación
   * Dixon-Coles.
   */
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
  // EXPECTED GOALS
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
    /*
     * Copiamos la estructura común
     * del simulador actual.
     */
    ...base,

    version:
      DIXON_COLES_VERSION,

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

      dixonColesRho:
        rho,

      scoreMatrixMaxGoals:
        MAX_MATRIX_GOALS,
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
        "dixon_coles_monte_carlo",

      version:
        DIXON_COLES_VERSION,

      goals: {
        model:
          "dixon_coles",

        attackAndOpponentDefense:
          true,

        lowScoreAdjustment:
          true,

        correctedScorelines: [
          "0-0",
          "0-1",
          "1-0",
          "1-1",
        ],

        rho,

        rhoCalibration:
          false,

        scoreMatrixMaxGoals:
          MAX_MATRIX_GOALS,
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
        "Dixon-Coles V1 conserva los mismos lambdas y pesos del modelo base, pero corrige la dependencia de marcadores bajos. El parámetro rho es provisional y todavía no ha sido calibrado mediante backtesting histórico.",
    },
  };
}

export type DixonColesSimulation =
  ReturnType<
    typeof simulateMatchDixonColes
  >;