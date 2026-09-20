import test from "node:test";
import assert from "node:assert/strict";

import {
  buildPlayerSignals,
  buildPlayersSignals,
  PLAYER_SIGNALS_VERSION,
} from "../../src/lib/players/player-signals.ts";

// =========================================================
// HELPERS
// =========================================================

function metric(
  value = null,
  {
    coveragePct =
      value === null
        ? null
        : 100,

    sampleSize =
      value === null
        ? 0
        : 5,

    exposureMinutes =
      value === null
        ? 0
        : 450,

    reliability =
      value === null
        ? "unavailable"
        : "sufficient_coverage",

    sampleQuality =
      value === null
        ? "unavailable"
        : "moderate",
  } = {}
) {
  return {
    value,

    sampleSize,

    coveragePct,

    exposureMinutes,

    reliability,

    sampleQuality,
  };
}

function unavailableMetric() {
  return metric(null);
}

function trend(
  shortValue = null,
  longValue = null,
  direction =
    "unavailable"
) {
  if (
    shortValue === null ||
    longValue === null
  ) {
    return {
      shortValue,

      longValue,

      delta: null,

      deltaPct: null,

      direction:
        "unavailable",
    };
  }

  const delta =
    shortValue -
    longValue;

  return {
    shortValue,

    longValue,

    delta,

    deltaPct:
      longValue !== 0
        ? (
            delta /
            Math.abs(
              longValue
            )
          ) * 100
        : null,

    direction,
  };
}

function blankMetrics() {
  return {
    rating:
      unavailableMetric(),

    goalsPer90:
      unavailableMetric(),

    assistsPer90:
      unavailableMetric(),

    shotsPer90:
      unavailableMetric(),

    shotsOnTargetPer90:
      unavailableMetric(),

    shotAccuracyPct:
      unavailableMetric(),

    keyPassesPer90:
      unavailableMetric(),

    chancesCreatedPer90:
      unavailableMetric(),

    passesPer90:
      unavailableMetric(),

    passAccuracyPct:
      unavailableMetric(),

    finalThirdPassesPer90:
      unavailableMetric(),

    touchesPer90:
      unavailableMetric(),

    possessionLostPer90:
      unavailableMetric(),

    successfulDribblesPer90:
      unavailableMetric(),

    dribbleSuccessPct:
      unavailableMetric(),

    duelsPer90:
      unavailableMetric(),

    duelWinPct:
      unavailableMetric(),

    tacklesPer90:
      unavailableMetric(),

    interceptionsPer90:
      unavailableMetric(),

    recoveriesPer90:
      unavailableMetric(),

    clearancesPer90:
      unavailableMetric(),

    foulsPer90:
      unavailableMetric(),

    foulsDrawnPer90:
      unavailableMetric(),

    yellowCardsPer90:
      unavailableMetric(),

    savesPer90:
      unavailableMetric(),
  };
}

function makeWindow(
  overrides = {},
  {
    minutes = 900,
    appearances = 10,
    sampleQuality =
      "strong",
  } = {}
) {
  return {
    matches: 20,

    squadEntries:
      appearances,

    appearances,

    minutes,

    sampleQuality,

    metrics: {
      ...blankMetrics(),
      ...overrides,
    },
  };
}

function makeAnalysis({
  id = "player-1",

  name =
    "Jugador Test",

  position =
    "Attacking Midfield",

  last5 = {},

  last10 = {},

  last20 = {},

  trends5 = {},

  trends10 = {},
} = {}) {
  return {
    player: {
      id,
      name,
      position,
    },

    windows: {
      last5:
        makeWindow(
          last5,
          {
            minutes: 350,
            appearances: 5,
            sampleQuality:
              "low",
          }
        ),

      last10:
        makeWindow(
          last10,
          {
            minutes: 700,
            appearances: 10,
            sampleQuality:
              "moderate",
          }
        ),

      last20:
        makeWindow(
          last20,
          {
            minutes: 1400,
            appearances: 20,
            sampleQuality:
              "strong",
          }
        ),
    },

    trends: {
      last5Vs20:
        trends5,

      last10Vs20:
        trends10,
    },
  };
}

function findSignal(
  result,
  key
) {
  const signal =
    result.signals.find(
      item =>
        item.key === key
    );

  assert.ok(
    signal,
    `No existe señal ${key}`
  );

  return signal;
}

// =========================================================
// 1. VERSIÓN
// =========================================================

test(
  "identifica player-signals-v1",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis()
      );

    assert.equal(
      result.version,
      PLAYER_SIGNALS_VERSION
    );

    assert.equal(
      result.version,
      "player-signals-v1"
    );
  }
);

// =========================================================
// 2. CREA LAS 9 SEÑALES
// =========================================================

test(
  "crea las nueve señales tácticas definidas",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis()
      );

    assert.equal(
      result.signals.length,
      9
    );

    const keys =
      result.signals.map(
        signal =>
          signal.key
      );

    assert.deepEqual(
      keys,
      [
        "shooting_threat",
        "creation",
        "ball_progression",
        "possession_security",
        "dribbling",
        "duel_strength",
        "defensive_activity",
        "discipline",
        "goalkeeping",
      ]
    );
  }
);

// =========================================================
// 3. AMENAZA DE TIRO
// =========================================================

test(
  "usa tiros por90 como métrica principal de amenaza de tiro",
  () => {
    const analysis =
      makeAnalysis({
        last5: {
          shotsPer90:
            metric(4.2),

          shotsOnTargetPer90:
            metric(1.8),
        },

        last20: {
          shotsPer90:
            metric(3.1),

          shotsOnTargetPer90:
            metric(1.2),

          shotAccuracyPct:
            metric(38),

          goalsPer90:
            metric(0.5),
        },

        trends5: {
          shotsPer90:
            trend(
              4.2,
              3.1,
              "up"
            ),
        },
      });

    const result =
      buildPlayerSignals(
        analysis
      );

    const signal =
      findSignal(
        result,
        "shooting_threat"
      );

    assert.equal(
      signal.primary.metric,
      "shotsPer90"
    );

    assert.equal(
      signal.primary.last5.value,
      4.2
    );

    assert.equal(
      signal.primary.last20.value,
      3.1
    );

    assert.equal(
      signal.primary
        .trend5Vs20
        .direction,
      "up"
    );
  }
);

// =========================================================
// 4. CREACIÓN
// =========================================================

test(
  "organiza correctamente la evidencia de creación",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          last20: {
            keyPassesPer90:
              metric(2.8),

            chancesCreatedPer90:
              metric(2.4),

            assistsPer90:
              metric(0.3),
          },
        })
      );

    const signal =
      findSignal(
        result,
        "creation"
      );

    assert.equal(
      signal.status,
      "available"
    );

    assert.equal(
      signal.primary.metric,
      "keyPassesPer90"
    );

    assert.equal(
      signal.supporting.length,
      2
    );

    assert.equal(
      signal.supporting[0]
        .metric,
      "chancesCreatedPer90"
    );
  }
);

// =========================================================
// 5. ESTADO PARCIAL
// =========================================================

test(
  "marca una señal como partial cuando solo existe parte de la evidencia",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          last20: {
            finalThirdPassesPer90:
              metric(6.4),

            passesPer90:
              unavailableMetric(),

            touchesPer90:
              unavailableMetric(),
          },
        })
      );

    const signal =
      findSignal(
        result,
        "ball_progression"
      );

    assert.equal(
      signal.status,
      "partial"
    );

    assert.equal(
      signal.confidence
        .availableMetrics,
      1
    );

    assert.equal(
      signal.confidence
        .totalMetrics,
      3
    );
  }
);

// =========================================================
// 6. COBERTURA CONSERVADORA
// =========================================================

test(
  "usa la menor cobertura conocida para la confianza de la señal",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          last20: {
            recoveriesPer90:
              metric(
                4.5,
                {
                  coveragePct:
                    100,
                }
              ),

            tacklesPer90:
              metric(
                2.1,
                {
                  coveragePct:
                    90,
                }
              ),

            interceptionsPer90:
              metric(
                1.2,
                {
                  coveragePct:
                    75,

                  reliability:
                    "low_coverage",
                }
              ),

            clearancesPer90:
              metric(
                3,
                {
                  coveragePct:
                    85,
                }
              ),
          },
        })
      );

    const signal =
      findSignal(
        result,
        "defensive_activity"
      );

    assert.equal(
      signal.confidence
        .minimumCoveragePct,
      75
    );

    assert.equal(
      signal.confidence
        .reliability,
      "low_coverage"
    );
  }
);

// =========================================================
// 7. CALIDAD DE MUESTRA
// =========================================================

test(
  "conserva la calidad de muestra del Player Engine",
  () => {
    const analysis =
      makeAnalysis({
        last20: {
          duelWinPct:
            metric(55),

          duelsPer90:
            metric(8),
        },
      });

    analysis.windows
      .last20
      .sampleQuality =
      "strong";

    const result =
      buildPlayerSignals(
        analysis
      );

    const signal =
      findSignal(
        result,
        "duel_strength"
      );

    assert.equal(
      signal.confidence
        .sampleQuality,
      "strong"
    );
  }
);

// =========================================================
// 8. PORTERO
// =========================================================

test(
  "activa la señal de portería para un goalkeeper",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          position:
            "Goalkeeper",

          last20: {
            savesPer90:
              metric(3.4),

            rating:
              metric(7.1),

            passAccuracyPct:
              metric(82),
          },
        })
      );

    const signal =
      findSignal(
        result,
        "goalkeeping"
      );

    assert.equal(
      signal.applicable,
      true
    );

    assert.equal(
      signal.status,
      "available"
    );

    assert.equal(
      signal.primary.metric,
      "savesPer90"
    );
  }
);

// =========================================================
// 9. JUGADOR DE CAMPO
// =========================================================

test(
  "marca portería como no aplicable para un jugador de campo",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          position:
            "Centre Back",
        })
      );

    const signal =
      findSignal(
        result,
        "goalkeeping"
      );

    assert.equal(
      signal.applicable,
      false
    );

    assert.equal(
      signal.status,
      "not_applicable"
    );

    assert.equal(
      signal.primary,
      null
    );

    assert.deepEqual(
      signal.supporting,
      []
    );
  }
);

// =========================================================
// 10. DELANTERO NO RECIBE SIGNAL DE PORTERO
// =========================================================

test(
  "mantiene señales ofensivas aplicables para jugador de campo",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          position:
            "Attacker",

          last20: {
            shotsPer90:
              metric(4),

            shotsOnTargetPer90:
              metric(2),

            shotAccuracyPct:
              metric(50),

            goalsPer90:
              metric(0.6),
          },
        })
      );

    const shooting =
      findSignal(
        result,
        "shooting_threat"
      );

    assert.equal(
      shooting.applicable,
      true
    );

    assert.equal(
      shooting.status,
      "available"
    );
  }
);

// =========================================================
// 11. SIN DATOS
// =========================================================

test(
  "marca unavailable cuando una señal no tiene datos",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis()
      );

    const signal =
      findSignal(
        result,
        "creation"
      );

    assert.equal(
      signal.status,
      "unavailable"
    );

    assert.equal(
      signal.confidence
        .availableMetrics,
      0
    );

    assert.equal(
      signal.confidence
        .reliability,
      "unavailable"
    );
  }
);

// =========================================================
// 12. NO TRANSFORMA UP/DOWN EN JUICIO
// =========================================================

test(
  "conserva la dirección estadística sin convertirla en valoración",
  () => {
    const result =
      buildPlayerSignals(
        makeAnalysis({
          last5: {
            yellowCardsPer90:
              metric(0.6),
          },

          last20: {
            yellowCardsPer90:
              metric(0.2),

            foulsPer90:
              metric(1.5),

            foulsDrawnPer90:
              metric(1),
          },

          trends5: {
            yellowCardsPer90:
              trend(
                0.6,
                0.2,
                "up"
              ),
          },
        })
      );

    const signal =
      findSignal(
        result,
        "discipline"
      );

    assert.equal(
      signal.primary
        .trend5Vs20
        .direction,
      "up"
    );

    assert.equal(
      result.methodology
        .scoring,
      "none"
    );

    assert.match(
      result.methodology
        .trendMeaning,
      /no implica/i
    );
  }
);

// =========================================================
// 13. VARIOS JUGADORES
// =========================================================

test(
  "puede generar señales para varios jugadores",
  () => {
    const results =
      buildPlayersSignals(
        [
          makeAnalysis({
            id: "A",
            name: "Jugador A",
          }),

          makeAnalysis({
            id: "B",
            name: "Jugador B",
          }),
        ]
      );

    assert.equal(
      results.length,
      2
    );

    assert.equal(
      results[0].player.id,
      "A"
    );

    assert.equal(
      results[1].player.id,
      "B"
    );
  }
);