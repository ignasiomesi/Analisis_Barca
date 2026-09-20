import test from "node:test";
import assert from "node:assert/strict";

import {
  simulateMatch,
} from "../../src/lib/simulation/match-simulator.ts";

/* =========================================================
   HELPERS
   ========================================================= */

function metric(
  value,
  {
    sampleQuality = "strong",
    reliability = "sufficient_coverage",
    sampleSize = 20,
    coveragePct = 100,
  } = {}
) {
  return {
    value,
    sampleSize,
    coveragePct,
    reliability,
    sampleQuality,
  };
}

function window({
  goalsFor,
  goalsAgainst,
  corners,
  yellowCards,
}) {
  return {
    sampleSize: 20,
    sampleQuality: "strong",

    metrics: {
      goalsForAverage:
        metric(goalsFor),

      goalsAgainstAverage:
        metric(goalsAgainst),

      cornersAverage:
        metric(corners),

      yellowCardsAverage:
        metric(yellowCards),
    },
  };
}

function teamAnalysis({
  id,
  nombre,
  venue,

  overall5,
  overall10,
  overall20,
  contextual20,
}) {
  return {
    team: {
      id,
      nombre,
    },

    contextualVenue:
      venue,

    overall: {
      windows: {
        5:
          window(
            overall5
          ),

        10:
          window(
            overall10
          ),

        20:
          window(
            overall20
          ),
      },
    },

    contextual: {
      windows: {
        /*
         * V1.1 utiliza contextual 20.
         *
         * Mantenemos 5 y 10 para que
         * el mock se parezca al objeto
         * real del motor estadístico.
         */
        5:
          window(
            contextual20
          ),

        10:
          window(
            contextual20
          ),

        20:
          window(
            contextual20
          ),
      },
    },
  };
}

function createAnalysis() {
  const barcelona =
    teamAnalysis({
      id: 1,
      nombre: "Barcelona",
      venue: "home",

      overall5: {
        goalsFor: 3,
        goalsAgainst: 0.8,
        corners: 7.2,
        yellowCards: 1.6,
      },

      overall10: {
        goalsFor: 2.7,
        goalsAgainst: 0.9,
        corners: 6.8,
        yellowCards: 1.8,
      },

      overall20: {
        goalsFor: 2.4,
        goalsAgainst: 1,
        corners: 6.4,
        yellowCards: 1.9,
      },

      contextual20: {
        goalsFor: 2.8,
        goalsAgainst: 0.7,
        corners: 7.5,
        yellowCards: 1.5,
      },
    });

  const rival =
    teamAnalysis({
      id: 2,
      nombre: "Rival",
      venue: "away",

      overall5: {
        goalsFor: 0.8,
        goalsAgainst: 1.8,
        corners: 3.4,
        yellowCards: 3.8,
      },

      overall10: {
        goalsFor: 0.9,
        goalsAgainst: 1.6,
        corners: 3.7,
        yellowCards: 3.5,
      },

      overall20: {
        goalsFor: 1,
        goalsAgainst: 1.5,
        corners: 3.9,
        yellowCards: 3.3,
      },

      contextual20: {
        goalsFor: 0.7,
        goalsAgainst: 1.9,
        corners: 3.2,
        yellowCards: 4,
      },
    });

  return {
    version: 1,

    nextMatch: {
      id: 999,

      date:
        "2026-10-10T16:30:00.000Z",

      competition: {
        id: 140,
        nombre: "La Liga",
      },

      home: {
        id: 1,
        nombre: "Barcelona",
      },

      away: {
        id: 2,
        nombre: "Rival",
      },
    },

    barcelona,

    rival,
  };
}

/* =========================================================
   TESTS BASE V1
   ========================================================= */

test(
  "genera exactamente la cantidad solicitada de simulaciones",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    const total =
      result.outcomes.homeWin.count +
      result.outcomes.draw.count +
      result.outcomes.awayWin.count;

    assert.equal(
      result.iterations,
      10_000
    );

    assert.equal(
      total,
      10_000
    );
  }
);

test(
  "las probabilidades de resultado suman aproximadamente 100%",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    const total =
      result.outcomes.homeWin.probabilityPct +
      result.outcomes.draw.probabilityPct +
      result.outcomes.awayWin.probabilityPct;

    assert.ok(
      Math.abs(
        total - 100
      ) <= 0.1,
      `Las probabilidades suman ${total}%`
    );
  }
);

test(
  "la simulación es determinística con los mismos datos",
  () => {
    const analysis =
      createAnalysis();

    const first =
      simulateMatch(
        analysis,
        10_000
      );

    const second =
      simulateMatch(
        analysis,
        10_000
      );

    assert.deepEqual(
      first,
      second
    );
  }
);

test(
  "modificar los goles recientes cambia el lambda y la semilla de goles",
  () => {
    const original =
      createAnalysis();

    const modified =
      createAnalysis();

    modified
      .barcelona
      .overall
      .windows[5]
      .metrics
      .goalsForAverage
      .value = 4.5;

    const first =
      simulateMatch(
        original,
        10_000
      );

    const second =
      simulateMatch(
        modified,
        10_000
      );

    assert.notEqual(
      first.parameters
        .homeGoalLambda,
      second.parameters
        .homeGoalLambda
    );

    assert.notEqual(
      first.seeds.goals,
      second.seeds.goals
    );
  }
);

test(
  "todos los goles simulados son enteros no negativos",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    for (
      const example
      of result.examples
    ) {
      assert.ok(
        Number.isInteger(
          example.homeGoals
        )
      );

      assert.ok(
        Number.isInteger(
          example.awayGoals
        )
      );

      assert.ok(
        example.homeGoals >= 0
      );

      assert.ok(
        example.awayGoals >= 0
      );
    }
  }
);

test(
  "los lambdas de goles son válidos y positivos",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.ok(
      Number.isFinite(
        result.parameters
          .homeGoalLambda
      )
    );

    assert.ok(
      Number.isFinite(
        result.parameters
          .awayGoalLambda
      )
    );

    assert.ok(
      result.parameters
        .homeGoalLambda > 0
    );

    assert.ok(
      result.parameters
        .awayGoalLambda > 0
    );
  }
);

test(
  "los goles medios se aproximan a sus lambdas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        100_000
      );

    assert.ok(
      Math.abs(
        result.expectedGoals.home -
        result.parameters.homeGoalLambda
      ) < 0.05
    );

    assert.ok(
      Math.abs(
        result.expectedGoals.away -
        result.parameters.awayGoalLambda
      ) < 0.05
    );
  }
);

test(
  "limita automáticamente cantidades de simulaciones demasiado bajas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        5
      );

    assert.equal(
      result.iterations,
      1_000
    );
  }
);

test(
  "limita automáticamente cantidades de simulaciones demasiado altas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        1_000_000
      );

    assert.equal(
      result.iterations,
      100_000
    );
  }
);

test(
  "genera diez ejemplos visuales",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.equal(
      result.examples.length,
      10
    );
  }
);

test(
  "los marcadores frecuentes están ordenados de mayor a menor",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    for (
      let i = 1;
      i <
      result
        .mostCommonScorelines
        .length;
      i++
    ) {
      assert.ok(
        result
          .mostCommonScorelines[
            i - 1
          ].count >=
        result
          .mostCommonScorelines[
            i
          ].count
      );
    }
  }
);

test(
  "la distribución de goles contiene todas las simulaciones",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    const total =
      result.goalDistribution
        .reduce(
          (
            sum,
            row
          ) =>
            sum +
            row.count,
          0
        );

    assert.equal(
      total,
      result.iterations
    );
  }
);

/* =========================================================
   TESTS CÓRNERS V1.1
   ========================================================= */

test(
  "los lambdas de córners son válidos",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.ok(
      Number.isFinite(
        result.parameters
          .homeCornerLambda
      )
    );

    assert.ok(
      Number.isFinite(
        result.parameters
          .awayCornerLambda
      )
    );

    assert.ok(
      result.parameters
        .homeCornerLambda >= 0
    );

    assert.ok(
      result.parameters
        .awayCornerLambda >= 0
    );
  }
);

test(
  "los córners medios se aproximan a sus lambdas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        100_000
      );

    assert.ok(
      Math.abs(
        result.expectedCorners.home -
        result.parameters.homeCornerLambda
      ) < 0.08
    );

    assert.ok(
      Math.abs(
        result.expectedCorners.away -
        result.parameters.awayCornerLambda
      ) < 0.08
    );
  }
);

test(
  "los córners simulados son enteros no negativos",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    for (
      const example
      of result.examples
    ) {
      assert.ok(
        Number.isInteger(
          example.homeCorners
        )
      );

      assert.ok(
        Number.isInteger(
          example.awayCorners
        )
      );

      assert.ok(
        example.homeCorners >= 0
      );

      assert.ok(
        example.awayCorners >= 0
      );
    }
  }
);

test(
  "la distribución de córners contiene todas las simulaciones",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.ok(
      result.cornerDistribution
    );

    const total =
      result.cornerDistribution
        .reduce(
          (
            sum,
            row
          ) =>
            sum +
            row.count,
          0
        );

    assert.equal(
      total,
      result.iterations
    );
  }
);

test(
  "cambiar los córners modifica la semilla de córners pero no la de goles",
  () => {
    const original =
      createAnalysis();

    const modified =
      createAnalysis();

    modified
      .barcelona
      .overall
      .windows[5]
      .metrics
      .cornersAverage
      .value = 10;

    const first =
      simulateMatch(
        original,
        10_000
      );

    const second =
      simulateMatch(
        modified,
        10_000
      );

    assert.notEqual(
      first.seeds.corners,
      second.seeds.corners
    );

    assert.equal(
      first.seeds.goals,
      second.seeds.goals
    );

    assert.equal(
      first.parameters
        .homeGoalLambda,
      second.parameters
        .homeGoalLambda
    );
  }
);

/* =========================================================
   TESTS AMARILLAS V1.1
   ========================================================= */

test(
  "los lambdas de amarillas son válidos",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.ok(
      Number.isFinite(
        result.parameters
          .homeYellowCardLambda
      )
    );

    assert.ok(
      Number.isFinite(
        result.parameters
          .awayYellowCardLambda
      )
    );

    assert.ok(
      result.parameters
        .homeYellowCardLambda >= 0
    );

    assert.ok(
      result.parameters
        .awayYellowCardLambda >= 0
    );
  }
);

test(
  "las amarillas medias se aproximan a sus lambdas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        100_000
      );

    assert.ok(
      Math.abs(
        result
          .expectedYellowCards
          .home -
        result.parameters
          .homeYellowCardLambda
      ) < 0.08
    );

    assert.ok(
      Math.abs(
        result
          .expectedYellowCards
          .away -
        result.parameters
          .awayYellowCardLambda
      ) < 0.08
    );
  }
);

test(
  "las amarillas simuladas son enteras y no negativas",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    for (
      const example
      of result.examples
    ) {
      assert.ok(
        Number.isInteger(
          example.homeYellowCards
        )
      );

      assert.ok(
        Number.isInteger(
          example.awayYellowCards
        )
      );

      assert.ok(
        example.homeYellowCards >= 0
      );

      assert.ok(
        example.awayYellowCards >= 0
      );
    }
  }
);

test(
  "la distribución de amarillas contiene todas las simulaciones",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.ok(
      result
        .yellowCardDistribution
    );

    const total =
      result
        .yellowCardDistribution
        .reduce(
          (
            sum,
            row
          ) =>
            sum +
            row.count,
          0
        );

    assert.equal(
      total,
      result.iterations
    );
  }
);

test(
  "cambiar las amarillas modifica su semilla pero no la de goles",
  () => {
    const original =
      createAnalysis();

    const modified =
      createAnalysis();

    modified
      .rival
      .contextual
      .windows[20]
      .metrics
      .yellowCardsAverage
      .value = 6;

    const first =
      simulateMatch(
        original,
        10_000
      );

    const second =
      simulateMatch(
        modified,
        10_000
      );

    assert.notEqual(
      first.seeds.yellowCards,
      second.seeds.yellowCards
    );

    assert.equal(
      first.seeds.goals,
      second.seeds.goals
    );
  }
);

/* =========================================================
   DATOS AUSENTES
   ========================================================= */

test(
  "datos de córners completamente ausentes producen null sin romper el simulador",
  () => {
    const analysis =
      createAnalysis();

    for (
      const team of [
        analysis.barcelona,
        analysis.rival,
      ]
    ) {
      for (
        const size of [
          5,
          10,
          20,
        ]
      ) {
        team
          .overall
          .windows[size]
          .metrics
          .cornersAverage
          .value = null;
      }

      team
        .contextual
        .windows[20]
        .metrics
        .cornersAverage
        .value = null;
    }

    const result =
      simulateMatch(
        analysis,
        10_000
      );

    assert.equal(
      result.parameters
        .homeCornerLambda,
      null
    );

    assert.equal(
      result.parameters
        .awayCornerLambda,
      null
    );

    assert.equal(
      result.expectedCorners.home,
      null
    );

    assert.equal(
      result.expectedCorners.away,
      null
    );

    assert.equal(
      result.expectedCorners.total,
      null
    );

    assert.equal(
      result.cornerDistribution,
      null
    );
  }
);

test(
  "datos de amarillas completamente ausentes producen null sin romper el simulador",
  () => {
    const analysis =
      createAnalysis();

    for (
      const team of [
        analysis.barcelona,
        analysis.rival,
      ]
    ) {
      for (
        const size of [
          5,
          10,
          20,
        ]
      ) {
        team
          .overall
          .windows[size]
          .metrics
          .yellowCardsAverage
          .value = null;
      }

      team
        .contextual
        .windows[20]
        .metrics
        .yellowCardsAverage
        .value = null;
    }

    const result =
      simulateMatch(
        analysis,
        10_000
      );

    assert.equal(
      result.parameters
        .homeYellowCardLambda,
      null
    );

    assert.equal(
      result.parameters
        .awayYellowCardLambda,
      null
    );

    assert.equal(
      result
        .expectedYellowCards
        .home,
      null
    );

    assert.equal(
      result
        .expectedYellowCards
        .away,
      null
    );

    assert.equal(
      result
        .expectedYellowCards
        .total,
      null
    );

    assert.equal(
      result
        .yellowCardDistribution,
      null
    );
  }
);

test(
  "simulation-v1.1 conserva una versión identificable",
  () => {
    const result =
      simulateMatch(
        createAnalysis(),
        10_000
      );

    assert.equal(
      result.version,
      "simulation-v1.1"
    );

    assert.equal(
      result.methodology.version,
      "simulation-v1.1"
    );
  }
);