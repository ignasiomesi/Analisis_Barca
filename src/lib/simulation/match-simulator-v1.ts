/**
 * Versión histórica (`simulation-v1`) conservada por compatibilidad con tests y snapshots previos.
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
  "simulation-v1";

const DEFAULT_ITERATIONS =
  10_000;

// =========================================================
// HELPERS
// =========================================================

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

// =========================================================
// CALIDAD DE MUESTRA
// =========================================================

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

// =========================================================
// COMBINACIÓN DE SEÑALES
// =========================================================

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

// =========================================================
// ATAQUE
// =========================================================

function attackStrength(
  team: TeamAnalysis
) {
  return combineSignals([
    {
      metric:
        team.overall
          .windows[5]
          .metrics
          .goalsForAverage,

      weight:
        0.4,
    },

    {
      metric:
        team.overall
          .windows[10]
          .metrics
          .goalsForAverage,

      weight:
        0.2,
    },

    {
      metric:
        team.overall
          .windows[20]
          .metrics
          .goalsForAverage,

      weight:
        0.15,
    },

    {
      metric:
        team.contextual
          .windows[20]
          .metrics
          .goalsForAverage,

      weight:
        0.25,
    },
  ]);
}

// =========================================================
// DEBILIDAD DEFENSIVA
// =========================================================

function defensiveWeakness(
  team: TeamAnalysis
) {
  return combineSignals([
    {
      metric:
        team.overall
          .windows[5]
          .metrics
          .goalsAgainstAverage,

      weight:
        0.4,
    },

    {
      metric:
        team.overall
          .windows[10]
          .metrics
          .goalsAgainstAverage,

      weight:
        0.2,
    },

    {
      metric:
        team.overall
          .windows[20]
          .metrics
          .goalsAgainstAverage,

      weight:
        0.15,
    },

    {
      metric:
        team.contextual
          .windows[20]
          .metrics
          .goalsAgainstAverage,

      weight:
        0.25,
    },
  ]);
}

// =========================================================
// LAMBDA DE GOLES
// =========================================================

function goalLambda(
  team: TeamAnalysis,
  opponent: TeamAnalysis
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
    attack === null ||
    opponentDefense === null
  ) {
    throw new Error(
      "Datos insuficientes para simular goles"
    );
  }

  /*
   * V1.0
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

// =========================================================
// RANDOM DETERMINÍSTICO
// =========================================================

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
  seed: number
) {
  let state =
    seed >>> 0;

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
  lambda: number,
  random: () => number
) {
  const limit =
    Math.exp(
      -lambda
    );

  let product =
    1;

  let count =
    0;

  do {
    count++;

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

function percentage(
  count: number,
  total: number
) {
  return round(
    (
      count /
      total
    ) *
      100
  );
}

// =========================================================
// SIMULADOR V1.0
// =========================================================

export function simulateMatchV1(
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

  // =======================================================
  // LOCAL / VISITANTE
  // =======================================================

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

  // =======================================================
  // PARÁMETROS
  // =======================================================

  const homeLambda =
    goalLambda(
      homeTeam,
      awayTeam
    );

  const awayLambda =
    goalLambda(
      awayTeam,
      homeTeam
    );

  // =======================================================
  // SEMILLA
  // =======================================================

  /*
   * Si los datos del partido
   * no cambian, la simulación
   * será reproducible.
   */
  const seed =
    hashSeed(
      [
        MODEL_VERSION,

        analysis
          .nextMatch
          .id,

        analysis
          .nextMatch
          .date,

        homeLambda
          .toFixed(
            6
          ),

        awayLambda
          .toFixed(
            6
          ),
      ].join(
        "|"
      )
    );

  const random =
    mulberry32(
      seed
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

  const examples: {
    simulation:
      number;

    homeGoals:
      number;

    awayGoals:
      number;
  }[] = [];

  // =======================================================
  // MONTE CARLO
  // =======================================================

  for (
    let i = 0;
    i < iterations;
    i++
  ) {
    const homeGoals =
      poisson(
        homeLambda,
        random
      );

    const awayGoals =
      poisson(
        awayLambda,
        random
      );

    totalHomeGoals +=
      homeGoals;

    totalAwayGoals +=
      awayGoals;

    // -----------------------------------------------------
    // RESULTADO
    // -----------------------------------------------------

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

    // -----------------------------------------------------
    // MARCADOR
    // -----------------------------------------------------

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

    // -----------------------------------------------------
    // GOLES TOTALES
    // -----------------------------------------------------

    const goals =
      homeGoals +
      awayGoals;

    const totalKey =
      goals >=
      5
        ? "5+"
        : String(
            goals
          );

    totalGoals.set(
      totalKey,
      (
        totalGoals.get(
          totalKey
        ) ??
        0
      ) +
        1
    );

    // -----------------------------------------------------
    // EJEMPLOS
    // -----------------------------------------------------

    if (
      examples.length <
      10
    ) {
      examples.push({
        simulation:
          i + 1,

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
  // SALIDA
  // =======================================================

  return {
    version:
      MODEL_VERSION,

    iterations,

    seed,

    match: {
      id:
        analysis
          .nextMatch
          .id,

      date:
        analysis
          .nextMatch
          .date,

      competition:
        analysis
          .nextMatch
          .competition,

      home:
        analysis
          .nextMatch
          .home,

      away:
        analysis
          .nextMatch
          .away,
    },

    parameters: {
      homeGoalLambda:
        round(
          homeLambda,
          3
        ),

      awayGoalLambda:
        round(
          awayLambda,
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

      total:
        round(
          (
            totalHomeGoals +
            totalAwayGoals
          ) /
            iterations,
          2
        ),
    },

    mostCommonScorelines,

    goalDistribution,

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

// =========================================================
// TIPO PÚBLICO
// =========================================================

export type MatchSimulationV1 =
  ReturnType<
    typeof simulateMatchV1
  >;