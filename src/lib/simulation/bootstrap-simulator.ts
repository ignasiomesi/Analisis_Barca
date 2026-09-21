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

type SeriesRow =
  TeamAnalysis["series"][number];

// =========================================================
// CONFIG
// =========================================================

export const BOOTSTRAP_VERSION =
  "historical-bootstrap-v1";

const DEFAULT_ITERATIONS =
  10_000;

const BOOTSTRAP_SEED_VERSION =
  "historical-bootstrap-v1";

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

function finite(
  value:
    unknown
): value is number {
  return (
    typeof value ===
      "number" &&
    Number.isFinite(
      value
    ) &&
    value >=
      0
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
// POOLS HISTÓRICOS
// =========================================================

function completedGoalRows(
  team:
    TeamAnalysis
) {
  return team
    .series
    .filter(
      row =>
        finite(
          row.goalsFor
        ) &&
        finite(
          row.goalsAgainst
        )
    );
}

function sampleRow(
  rows:
    SeriesRow[],
  random:
    () =>
      number
) {
  if (
    rows.length ===
    0
  ) {
    return null;
  }

  const index =
    Math.min(
      rows.length -
        1,
      Math.floor(
        random() *
          rows.length
      )
    );

  return (
    rows[
      index
    ] ??
    null
  );
}

// =========================================================
// GOL EMPÍRICO
// =========================================================

function empiricalGoal({
  ownAttack,
  opponentDefense,
  random,
}: {
  ownAttack:
    number;

  opponentDefense:
    number;

  random:
    () =>
      number;
}) {
  /*
   * Equivalente conceptual al 50/50 del
   * modelo base, pero sin calcular lambda
   * ni asumir Poisson.
   *
   * En cada repetición el gol simulado
   * procede de una observación histórica:
   *
   * - producción propia
   * - goles concedidos por el rival
   *
   * ambas fuentes tienen la misma
   * probabilidad.
   */
  return (
    random() <
      0.5
      ? ownAttack
      : opponentDefense
  );
}

// =========================================================
// BINS
// =========================================================

function totalGoalKey(
  goals:
    number
) {
  return (
    goals >=
      5
      ? "5+"
      : String(
          goals
        )
  );
}

function cornerBin(
  corners:
    number
):
  | "0-5"
  | "6-8"
  | "9-11"
  | "12-14"
  | "15+" {
  if (
    corners <=
    5
  ) {
    return "0-5";
  }

  if (
    corners <=
    8
  ) {
    return "6-8";
  }

  if (
    corners <=
    11
  ) {
    return "9-11";
  }

  if (
    corners <=
    14
  ) {
    return "12-14";
  }

  return "15+";
}

function yellowBin(
  cards:
    number
):
  | "0-2"
  | "3-4"
  | "5-6"
  | "7-8"
  | "9+" {
  if (
    cards <=
    2
  ) {
    return "0-2";
  }

  if (
    cards <=
    4
  ) {
    return "3-4";
  }

  if (
    cards <=
    6
  ) {
    return "5-6";
  }

  if (
    cards <=
    8
  ) {
    return "7-8";
  }

  return "9+";
}

// =========================================================
// SIMULADOR BOOTSTRAP
// =========================================================

export function simulateMatchBootstrap(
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
   * La salida del modelo base nos sirve
   * como contrato común.
   *
   * Después reemplazamos todos los
   * resultados que Bootstrap calcula
   * directamente.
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
  // MUESTRAS HISTÓRICAS
  // =======================================================

  const homePool =
    completedGoalRows(
      homeTeam
    );

  const awayPool =
    completedGoalRows(
      awayTeam
    );

  if (
    homePool.length ===
    0
  ) {
    throw new Error(
      `Bootstrap: no existen marcadores históricos válidos para ${homeTeam.team.nombre}.`
    );
  }

  if (
    awayPool.length ===
    0
  ) {
    throw new Error(
      `Bootstrap: no existen marcadores históricos válidos para ${awayTeam.team.nombre}.`
    );
  }

  // =======================================================
  // SEED
  // =======================================================

  const bootstrapSeed =
    hashSeed(
      [
        BOOTSTRAP_SEED_VERSION,

        analysis
          .nextMatch
          .id,

        analysis
          .nextMatch
          .date,

        homeTeam
          .team
          .id,

        awayTeam
          .team
          .id,

        homePool
          .map(
            row =>
              row.matchId
          )
          .join(
            ","
          ),

        awayPool
          .map(
            row =>
              row.matchId
          )
          .join(
            ","
          ),
      ].join(
        "|"
      )
    );

  const random =
    mulberry32(
      bootstrapSeed
    );

  // =======================================================
  // CONTADORES DE RESULTADO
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

  // =======================================================
  // CÓRNERS
  // =======================================================

  let totalHomeCorners =
    0;

  let totalAwayCorners =
    0;

  let homeCornerSamples =
    0;

  let awayCornerSamples =
    0;

  let pairedCornerSamples =
    0;

  // =======================================================
  // AMARILLAS
  // =======================================================

  let totalHomeYellowCards =
    0;

  let totalAwayYellowCards =
    0;

  let homeYellowSamples =
    0;

  let awayYellowSamples =
    0;

  let pairedYellowSamples =
    0;

  // =======================================================
  // DISTRIBUCIONES
  // =======================================================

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

  const totalCorners =
    new Map<
      string,
      number
    >([
      [
        "0-5",
        0,
      ],

      [
        "6-8",
        0,
      ],

      [
        "9-11",
        0,
      ],

      [
        "12-14",
        0,
      ],

      [
        "15+",
        0,
      ],
    ]);

  const totalYellowCards =
    new Map<
      string,
      number
    >([
      [
        "0-2",
        0,
      ],

      [
        "3-4",
        0,
      ],

      [
        "5-6",
        0,
      ],

      [
        "7-8",
        0,
      ],

      [
        "9+",
        0,
      ],
    ]);

  // =======================================================
  // EJEMPLOS
  // =======================================================

  const examples: {
    simulation:
      number;

    homeGoals:
      number;

    awayGoals:
      number;

    homeCorners:
      number | null;

    awayCorners:
      number | null;

    homeYellowCards:
      number | null;

    awayYellowCards:
      number | null;

    bootstrapSources: {
      homeMatchId:
        number;

      awayMatchId:
        number;
    };
  }[] =
    [];

  // =======================================================
  // BOOTSTRAP
  // =======================================================

  for (
    let i = 0;
    i <
    iterations;
    i++
  ) {
    /*
     * Muestreo CON reemplazo.
     *
     * Un mismo partido histórico puede
     * aparecer múltiples veces.
     */
    const homeRow =
      sampleRow(
        homePool,
        random
      );

    const awayRow =
      sampleRow(
        awayPool,
        random
      );

    if (
      !homeRow ||
      !awayRow ||
      !finite(
        homeRow.goalsFor
      ) ||
      !finite(
        homeRow.goalsAgainst
      ) ||
      !finite(
        awayRow.goalsFor
      ) ||
      !finite(
        awayRow.goalsAgainst
      )
    ) {
      throw new Error(
        "Bootstrap: observación histórica inválida."
      );
    }

    // =====================================================
    // GOLES
    // =====================================================

    const homeGoals =
      empiricalGoal({
        ownAttack:
          homeRow
            .goalsFor,

        opponentDefense:
          awayRow
            .goalsAgainst,

        random,
      });

    const awayGoals =
      empiricalGoal({
        ownAttack:
          awayRow
            .goalsFor,

        opponentDefense:
          homeRow
            .goalsAgainst,

        random,
      });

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

    const goalKey =
      totalGoalKey(
        homeGoals +
          awayGoals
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

    // =====================================================
    // CÓRNERS
    // =====================================================

    const homeCorners =
      finite(
        homeRow.corners
      )
        ? homeRow.corners
        : null;

    const awayCorners =
      finite(
        awayRow.corners
      )
        ? awayRow.corners
        : null;

    if (
      homeCorners !==
      null
    ) {
      totalHomeCorners +=
        homeCorners;

      homeCornerSamples +=
        1;
    }

    if (
      awayCorners !==
      null
    ) {
      totalAwayCorners +=
        awayCorners;

      awayCornerSamples +=
        1;
    }

    if (
      homeCorners !==
        null &&
      awayCorners !==
        null
    ) {
      pairedCornerSamples +=
        1;

      const key =
        cornerBin(
          homeCorners +
            awayCorners
        );

      totalCorners.set(
        key,
        (
          totalCorners.get(
            key
          ) ??
          0
        ) +
          1
      );
    }

    // =====================================================
    // AMARILLAS
    // =====================================================

    const homeYellowCards =
      finite(
        homeRow
          .yellowCards
      )
        ? homeRow
            .yellowCards
        : null;

    const awayYellowCards =
      finite(
        awayRow
          .yellowCards
      )
        ? awayRow
            .yellowCards
        : null;

    if (
      homeYellowCards !==
      null
    ) {
      totalHomeYellowCards +=
        homeYellowCards;

      homeYellowSamples +=
        1;
    }

    if (
      awayYellowCards !==
      null
    ) {
      totalAwayYellowCards +=
        awayYellowCards;

      awayYellowSamples +=
        1;
    }

    if (
      homeYellowCards !==
        null &&
      awayYellowCards !==
        null
    ) {
      pairedYellowSamples +=
        1;

      const key =
        yellowBin(
          homeYellowCards +
            awayYellowCards
        );

      totalYellowCards.set(
        key,
        (
          totalYellowCards.get(
            key
          ) ??
          0
        ) +
          1
      );
    }

    // =====================================================
    // EJEMPLOS
    // =====================================================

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

        bootstrapSources: {
          homeMatchId:
            homeRow
              .matchId,

          awayMatchId:
            awayRow
              .matchId,
        },
      });
    }
  }

  // =========================================================
  // MARCADORES MÁS COMUNES
  // =========================================================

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

  // =========================================================
  // DISTRIBUCIÓN DE GOLES
  // =========================================================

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

  // =========================================================
  // DISTRIBUCIÓN DE CÓRNERS
  // =========================================================

  const cornerDistribution =
    pairedCornerSamples >
      0
      ? [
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
              ) ??
              0;

            return {
              corners,

              count,

              probabilityPct:
                percentage(
                  count,
                  pairedCornerSamples
                ),
            };
          }
        )
      : null;

  // =========================================================
  // DISTRIBUCIÓN DE AMARILLAS
  // =========================================================

  const yellowCardDistribution =
    pairedYellowSamples >
      0
      ? [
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
              ) ??
              0;

            return {
              cards,

              count,

              probabilityPct:
                percentage(
                  count,
                  pairedYellowSamples
                ),
            };
          }
        )
      : null;

  // =========================================================
  // ESPERADOS
  // =========================================================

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

  const expectedHomeCorners =
    homeCornerSamples >
      0
      ? round(
          totalHomeCorners /
            homeCornerSamples,
          2
        )
      : null;

  const expectedAwayCorners =
    awayCornerSamples >
      0
      ? round(
          totalAwayCorners /
            awayCornerSamples,
          2
        )
      : null;

  const expectedHomeYellowCards =
    homeYellowSamples >
      0
      ? round(
          totalHomeYellowCards /
            homeYellowSamples,
          2
        )
      : null;

  const expectedAwayYellowCards =
    awayYellowSamples >
      0
      ? round(
          totalAwayYellowCards /
            awayYellowSamples,
          2
        )
      : null;

  // =========================================================
  // OUTPUT
  // =========================================================

  return {
    ...base,

    version:
      BOOTSTRAP_VERSION,

    baseVersion:
      base.version,

    iterations,

    seed:
      bootstrapSeed,

    seeds: {
      goals:
        bootstrapSeed,

      corners:
        bootstrapSeed,

      yellowCards:
        bootstrapSeed,
    },

    parameters: {
      ...base.parameters,

      homeGoalLambda:
        null,

      awayGoalLambda:
        null,

      homeCornerLambda:
        null,

      awayCornerLambda:
        null,

      homeYellowCardLambda:
        null,

      awayYellowCardLambda:
        null,

      bootstrap: {
        sampling:
          "with_replacement",

        homeSampleSize:
          homePool.length,

        awaySampleSize:
          awayPool.length,

        attackOpponentDefenseMix:
          "50_50_empirical",

        poisson:
          false,

        parametricDistribution:
          false,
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

    expectedCorners: {
      home:
        expectedHomeCorners,

      away:
        expectedAwayCorners,

      total:
        expectedHomeCorners ===
          null ||
        expectedAwayCorners ===
          null
          ? null
          : round(
              expectedHomeCorners +
                expectedAwayCorners,
              2
            ),
    },

    expectedYellowCards: {
      home:
        expectedHomeYellowCards,

      away:
        expectedAwayYellowCards,

      total:
        expectedHomeYellowCards ===
          null ||
        expectedAwayYellowCards ===
          null
          ? null
          : round(
              expectedHomeYellowCards +
                expectedAwayYellowCards,
              2
            ),
    },

    mostCommonScorelines,

    goalDistribution,

    cornerDistribution,

    yellowCardDistribution,

    examples,

    methodology: {
      ...base.methodology,

      model:
        "historical_nonparametric_bootstrap",

      version:
        BOOTSTRAP_VERSION,

      goals: {
        model:
          "empirical_bootstrap",

        poisson:
          false,

        attackAndOpponentDefense:
          true,

        attackWeight:
          0.5,

        opponentDefenseWeight:
          0.5,

        sampling:
          "with_replacement",
      },

      corners: {
        model:
          "empirical_bootstrap",

        ownTeamHistoryOnly:
          true,

        opponentCornersConceded:
          false,

        sampling:
          "with_replacement",
      },

      yellowCards: {
        model:
          "empirical_bootstrap",

        ownTeamHistoryOnly:
          true,

        sampling:
          "with_replacement",
      },

      historicalSamples: {
        home:
          homePool.length,

        away:
          awayPool.length,
      },

      deterministic:
        true,

      parametricDistribution:
        false,

      note:
        "Bootstrap histórico V1 remuestrea con reemplazo los partidos reales disponibles. Los goles se construyen mediante una mezcla empírica 50/50 entre producción ofensiva propia y goles concedidos por el rival. No presupone una distribución Poisson.",
    },
  };
}

export type BootstrapSimulation =
  ReturnType<
    typeof simulateMatchBootstrap
  >;