import test from "node:test";
import assert from "node:assert/strict";

import {
  buildTacticalMatchupEngine,
  classifyTacticalRole,
  MATCHUP_ENGINE_VERSION,
} from "../../src/lib/tactics/matchup-engine.ts";

// =========================================================
// HELPERS
// =========================================================

function metric(
  value,
  {
    coveragePct = 100,
    sampleQuality = "strong",
    reliability = "sufficient_coverage",
  } = {}
) {
  return {
    value,

    sampleSize: 10,

    coveragePct,

    exposureMinutes:
      900,

    reliability,

    sampleQuality,
  };
}

function trend(
  shortValue,
  longValue,
  direction = "stable"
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

function makeSignal({
  key,

  label = key,

  metricName =
    `${key}_metric`,

  metricLabel =
    `${key} metric`,

  last5 = 2,

  last10 = 1.5,

  last20 = 1,

  trend5Direction =
    "up",

  trend10Direction =
    "up",

  coveragePct = 100,

  sampleQuality =
    "strong",

  reliability =
    "sufficient_coverage",

  status =
    "available",
} = {}) {
  const last5Metric =
    metric(
      last5,
      {
        coveragePct,
        sampleQuality,
        reliability,
      }
    );

  const last10Metric =
    metric(
      last10,
      {
        coveragePct,
        sampleQuality,
        reliability,
      }
    );

  const last20Metric =
    metric(
      last20,
      {
        coveragePct,
        sampleQuality,
        reliability,
      }
    );

  return {
    key,

    label,

    description:
      `Señal ${key}`,

    applicable: true,

    status,

    primary:
      status ===
        "unavailable"
        ? null
        : {
            metric:
              metricName,

            label:
              metricLabel,

            unit:
              "per90",

            last5:
              last5Metric,

            last10:
              last10Metric,

            last20:
              last20Metric,

            trend5Vs20:
              trend(
                last5,
                last20,
                trend5Direction
              ),

            trend10Vs20:
              trend(
                last10,
                last20,
                trend10Direction
              ),
          },

    supporting: [],

    confidence: {
      reliability:
        status ===
          "unavailable"
          ? "unavailable"
          : reliability,

      sampleQuality:
        status ===
          "unavailable"
          ? "unavailable"
          : sampleQuality,

      minimumCoveragePct:
        status ===
          "unavailable"
          ? null
          : coveragePct,

      availableMetrics:
        status ===
          "unavailable"
          ? 0
          : 1,

      totalMetrics: 1,
    },
  };
}

function makePlayer({
  id,
  name,
  position,
  signals = [],
}) {
  return {
    version:
      "player-signals-v1",

    player: {
      id,
      name,
      position,
    },

    signals,

    methodology: {
      scoring:
        "none",

      interpretation:
        "test",

      confidence:
        "test",

      trendMeaning:
        "test",
    },
  };
}

function makeTeam({
  id,
  name,
  players,
}) {
  return {
    id,
    name,
    players,
  };
}

// =========================================================
// SIGNALS ESTÁNDAR
// =========================================================

function wideAttackerSignals(
  options = {}
) {
  return [
    makeSignal({
      key:
        "dribbling",

      metricName:
        "successfulDribblesPer90",

      metricLabel:
        "Regates exitosos por 90",

      ...options,
    }),

    makeSignal({
      key:
        "creation",

      metricName:
        "keyPassesPer90",

      metricLabel:
        "Pases clave por 90",

      ...options,
    }),

    makeSignal({
      key:
        "shooting_threat",

      metricName:
        "shotsPer90",

      metricLabel:
        "Tiros por 90",

      ...options,
    }),
  ];
}

function defenderSignals(
  options = {}
) {
  return [
    makeSignal({
      key:
        "duel_strength",

      metricName:
        "duelWinPct",

      metricLabel:
        "Duelos ganados",

      ...options,
    }),

    makeSignal({
      key:
        "defensive_activity",

      metricName:
        "recoveriesPer90",

      metricLabel:
        "Recuperaciones por 90",

      ...options,
    }),

    makeSignal({
      key:
        "discipline",

      metricName:
        "yellowCardsPer90",

      metricLabel:
        "Amarillas por 90",

      ...options,
    }),
  ];
}

function strikerSignals(
  options = {}
) {
  return [
    makeSignal({
      key:
        "shooting_threat",

      metricName:
        "shotsPer90",

      ...options,
    }),

    makeSignal({
      key:
        "creation",

      metricName:
        "keyPassesPer90",

      ...options,
    }),

    makeSignal({
      key:
        "duel_strength",

      metricName:
        "duelWinPct",

      ...options,
    }),
  ];
}

// =========================================================
// 1. CLASIFICACIÓN DE POSICIONES
// =========================================================

test(
  "clasifica correctamente posiciones tácticas",
  () => {
    assert.equal(
      classifyTacticalRole(
        "Goalkeeper"
      ),
      "goalkeeper"
    );

    assert.equal(
      classifyTacticalRole(
        "Right Back"
      ),
      "right_back"
    );

    assert.equal(
      classifyTacticalRole(
        "Left Wing Back"
      ),
      "left_back"
    );

    assert.equal(
      classifyTacticalRole(
        "Centre Back"
      ),
      "centre_back"
    );

    assert.equal(
      classifyTacticalRole(
        "Defensive Midfield"
      ),
      "defensive_midfield"
    );

    assert.equal(
      classifyTacticalRole(
        "Central Midfield"
      ),
      "central_midfield"
    );

    assert.equal(
      classifyTacticalRole(
        "Attacking Midfield"
      ),
      "attacking_midfield"
    );

    assert.equal(
      classifyTacticalRole(
        "Right Midfield"
      ),
      "right_wide"
    );

    assert.equal(
      classifyTacticalRole(
        "Left Winger"
      ),
      "left_wide"
    );

    assert.equal(
      classifyTacticalRole(
        "Attacker"
      ),
      "attacker"
    );

    assert.equal(
      classifyTacticalRole(
        null
      ),
      "unknown"
    );
  }
);

// =========================================================
// 2. VERSIÓN Y METODOLOGÍA
// =========================================================

test(
  "expone versión y metodología conservadora",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "Equipo A",
          players: [],
        }),

        makeTeam({
          id: "B",
          name: "Equipo B",
          players: [],
        })
      );

    assert.equal(
      result.version,
      MATCHUP_ENGINE_VERSION
    );

    assert.equal(
      result.version,
      "matchup-engine-v1"
    );

    assert.equal(
      result.methodology
        .basis,
      "positional_matchup"
    );

    assert.equal(
      result.methodology
        .spatialData,
      false
    );

    assert.equal(
      result.methodology
        .winnerSelection,
      false
    );

    assert.equal(
      result.methodology
        .scoring,
      "none"
    );
  }
);

// =========================================================
// 3. LEFT WIDE VS RIGHT BACK
// =========================================================

test(
  "detecta Left Wide contra Right Back",
  () => {
    const attacker =
      makePlayer({
        id: "LW-A",
        name:
          "Extremo izquierdo A",
        position:
          "Left Midfield",
        signals:
          wideAttackerSignals(),
      });

    const defender =
      makePlayer({
        id: "RB-B",
        name:
          "Lateral derecho B",
        position:
          "Right Back",
        signals:
          defenderSignals(),
      });

    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "Equipo A",
          players: [
            attacker,
          ],
        }),

        makeTeam({
          id: "B",
          name: "Equipo B",
          players: [
            defender,
          ],
        })
      );

    assert.equal(
      result.matchups.length,
      1
    );

    const matchup =
      result.matchups[0];

    assert.equal(
      matchup.direction,
      "team_a_attacking"
    );

    assert.equal(
      matchup.relation,
      "left_wide_vs_right_back"
    );

    assert.equal(
      matchup.attacker.id,
      "LW-A"
    );

    assert.equal(
      matchup.attacker.role,
      "left_wide"
    );

    assert.equal(
      matchup.defender.id,
      "RB-B"
    );

    assert.equal(
      matchup.defender.role,
      "right_back"
    );
  }
);

// =========================================================
// 4. RIGHT WIDE VS LEFT BACK
// =========================================================

test(
  "detecta Right Wide contra Left Back",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "Equipo A",
          players: [
            makePlayer({
              id: "RW",
              name: "RW",
              position:
                "Right Midfield",
              signals:
                wideAttackerSignals(),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "Equipo B",
          players: [
            makePlayer({
              id: "LB",
              name: "LB",
              position:
                "Left Back",
              signals:
                defenderSignals(),
            }),
          ],
        })
      );

    assert.equal(
      result.matchups.length,
      1
    );

    assert.equal(
      result.matchups[0]
        .relation,
      "right_wide_vs_left_back"
    );
  }
);

// =========================================================
// 5. DELANTERO VS CENTRAL
// =========================================================

test(
  "detecta Attacker contra Centre Back",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "Equipo A",
          players: [
            makePlayer({
              id: "ST",
              name: "Delantero",
              position:
                "Attacker",
              signals:
                strikerSignals(),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "Equipo B",
          players: [
            makePlayer({
              id: "CB",
              name: "Central",
              position:
                "Centre Back",
              signals:
                defenderSignals(),
            }),
          ],
        })
      );

    assert.equal(
      result.matchups.length,
      1
    );

    assert.equal(
      result.matchups[0]
        .relation,
      "attacker_vs_centre_back"
    );
  }
);

// =========================================================
// 6. AMBAS DIRECCIONES
// =========================================================

test(
  "construye matchups en ambas direcciones del partido",
  () => {
    const teamA =
      makeTeam({
        id: "A",
        name: "Equipo A",

        players: [
          makePlayer({
            id: "A-LW",
            name: "A LW",
            position:
              "Left Midfield",
            signals:
              wideAttackerSignals(),
          }),

          makePlayer({
            id: "A-RB",
            name: "A RB",
            position:
              "Right Back",
            signals:
              defenderSignals(),
          }),
        ],
      });

    const teamB =
      makeTeam({
        id: "B",
        name: "Equipo B",

        players: [
          makePlayer({
            id: "B-LW",
            name: "B LW",
            position:
              "Left Midfield",
            signals:
              wideAttackerSignals(),
          }),

          makePlayer({
            id: "B-RB",
            name: "B RB",
            position:
              "Right Back",
            signals:
              defenderSignals(),
          }),
        ],
      });

    const result =
      buildTacticalMatchupEngine(
        teamA,
        teamB
      );

    assert.equal(
      result.matchups.length,
      2
    );

    const directions =
      result.matchups.map(
        matchup =>
          matchup.direction
      );

    assert.ok(
      directions.includes(
        "team_a_attacking"
      )
    );

    assert.ok(
      directions.includes(
        "team_b_attacking"
      )
    );
  }
);

// =========================================================
// 7. EVIDENCIA ESTRUCTURADA
// =========================================================

test(
  "conserva valores, tendencias y cobertura de las señales",
  () => {
    const attacker =
      makePlayer({
        id: "LW",
        name: "LW",
        position:
          "Left Midfield",

        signals: [
          makeSignal({
            key:
              "dribbling",

            metricName:
              "successfulDribblesPer90",

            last5: 3,

            last10: 2.5,

            last20: 2,

            coveragePct:
              90,

            trend5Direction:
              "up",
          }),

          makeSignal({
            key:
              "creation",

            metricName:
              "keyPassesPer90",
          }),

          makeSignal({
            key:
              "shooting_threat",

            metricName:
              "shotsPer90",
          }),
        ],
      });

    const defender =
      makePlayer({
        id: "RB",
        name: "RB",
        position:
          "Right Back",

        signals:
          defenderSignals(),
      });

    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",
          players: [
            attacker,
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",
          players: [
            defender,
          ],
        })
      );

    const evidence =
      result.matchups[0]
        .attackerEvidence
        .find(
          item =>
            item.signalKey ===
            "dribbling"
        );

    assert.ok(
      evidence
    );

    assert.equal(
      evidence.metric,
      "successfulDribblesPer90"
    );

    assert.equal(
      evidence.last5,
      3
    );

    assert.equal(
      evidence.last10,
      2.5
    );

    assert.equal(
      evidence.last20,
      2
    );

    assert.equal(
      evidence.trend5Vs20,
      "up"
    );

    assert.equal(
      evidence.coveragePct,
      90
    );
  }
);

// =========================================================
// 8. CALIDAD SUFFICIENT
// =========================================================

test(
  "marca sufficient con evidencia completa, cobertura suficiente y muestra útil",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "LW",
              name: "LW",
              position:
                "Left Midfield",

              signals:
                wideAttackerSignals({
                  coveragePct:
                    90,

                  sampleQuality:
                    "strong",
                }),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "RB",
              name: "RB",
              position:
                "Right Back",

              signals:
                defenderSignals({
                  coveragePct:
                    85,

                  sampleQuality:
                    "moderate",
                }),
            }),
          ],
        })
      );

    const quality =
      result.matchups[0]
        .dataQuality;

    assert.equal(
      quality.status,
      "sufficient"
    );

    assert.equal(
      quality.attacker
        .availableSignals,
      3
    );

    assert.equal(
      quality.attacker
        .requestedSignals,
      3
    );

    assert.equal(
      quality.defender
        .availableSignals,
      3
    );

    assert.equal(
      quality.defender
        .requestedSignals,
      3
    );
  }
);

// =========================================================
// 9. COBERTURA BAJA
// =========================================================

test(
  "marca limited cuando un lado tiene cobertura baja",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "LW",
              name: "LW",
              position:
                "Left Midfield",

              signals:
                wideAttackerSignals(),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "RB",
              name: "RB",
              position:
                "Right Back",

              signals:
                defenderSignals({
                  coveragePct:
                    70,

                  reliability:
                    "low_coverage",
                }),
            }),
          ],
        })
      );

    assert.equal(
      result.matchups[0]
        .dataQuality
        .status,
      "limited"
    );

    assert.equal(
      result.matchups[0]
        .dataQuality
        .defender
        .reliability,
      "low_coverage"
    );
  }
);

// =========================================================
// 10. MUESTRA PEQUEÑA
// =========================================================

test(
  "marca limited cuando la muestra es low",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "LW",
              name: "LW",
              position:
                "Left Midfield",

              signals:
                wideAttackerSignals({
                  sampleQuality:
                    "low",
                }),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "RB",
              name: "RB",
              position:
                "Right Back",

              signals:
                defenderSignals(),
            }),
          ],
        })
      );

    assert.equal(
      result.matchups[0]
        .dataQuality
        .status,
      "limited"
    );

    assert.equal(
      result.matchups[0]
        .dataQuality
        .attacker
        .sampleQuality,
      "low"
    );
  }
);

// =========================================================
// 11. SEÑALES INCOMPLETAS
// =========================================================

test(
  "no llama sufficient a un matchup con señales incompletas",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "LW",
              name: "LW",
              position:
                "Left Midfield",

              signals: [
                makeSignal({
                  key:
                    "dribbling",

                  metricName:
                    "successfulDribblesPer90",
                }),
              ],
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "RB",
              name: "RB",
              position:
                "Right Back",

              signals:
                defenderSignals(),
            }),
          ],
        })
      );

    const quality =
      result.matchups[0]
        .dataQuality;

    assert.equal(
      quality.attacker
        .availableSignals,
      1
    );

    assert.equal(
      quality.attacker
        .requestedSignals,
      3
    );

    assert.equal(
      quality.status,
      "limited"
    );
  }
);

// =========================================================
// 12. EVIDENCIA AUSENTE
// =========================================================

test(
  "marca unavailable cuando uno de los lados no tiene evidencia",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "LW",
              name: "LW",
              position:
                "Left Midfield",

              signals:
                wideAttackerSignals(),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "RB",
              name: "RB",
              position:
                "Right Back",

              signals: [],
            }),
          ],
        })
      );

    const matchup =
      result.matchups[0];

    assert.equal(
      matchup.defenderEvidence
        .length,
      0
    );

    assert.equal(
      matchup.dataQuality
        .status,
      "unavailable"
    );
  }
);

// =========================================================
// 13. POSICIONES NO COMPATIBLES
// =========================================================

test(
  "no crea enfrentamientos para roles sin una regla compatible",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "GK-A",
              name: "Portero A",
              position:
                "Goalkeeper",

              signals: [],
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "GK-B",
              name: "Portero B",
              position:
                "Goalkeeper",

              signals: [],
            }),
          ],
        })
      );

    assert.equal(
      result.matchups.length,
      0
    );
  }
);

// =========================================================
// 14. ID DETERMINISTA
// =========================================================

test(
  "genera IDs estables para el mismo matchup",
  () => {
    const teamA =
      makeTeam({
        id: "A",
        name: "A",

        players: [
          makePlayer({
            id: "LW",
            name: "LW",
            position:
              "Left Midfield",

            signals:
              wideAttackerSignals(),
          }),
        ],
      });

    const teamB =
      makeTeam({
        id: "B",
        name: "B",

        players: [
          makePlayer({
            id: "RB",
            name: "RB",
            position:
              "Right Back",

            signals:
              defenderSignals(),
          }),
        ],
      });

    const first =
      buildTacticalMatchupEngine(
        teamA,
        teamB
      );

    const second =
      buildTacticalMatchupEngine(
        teamA,
        teamB
      );

    assert.equal(
      first.matchups[0].id,
      second.matchups[0].id
    );

    assert.equal(
      first.matchups[0].id,
      "team_a_attacking:left_wide_vs_right_back:LW:RB"
    );
  }
);

// =========================================================
// 15. SIN GANADOR NI SCORE
// =========================================================

test(
  "el resultado no inventa ganador ni puntuación del matchup",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",

          players: [
            makePlayer({
              id: "ST",
              name: "ST",
              position:
                "Attacker",

              signals:
                strikerSignals(),
            }),
          ],
        }),

        makeTeam({
          id: "B",
          name: "B",

          players: [
            makePlayer({
              id: "CB",
              name: "CB",
              position:
                "Centre Back",

              signals:
                defenderSignals(),
            }),
          ],
        })
      );

    const matchup =
      result.matchups[0];

    assert.equal(
      "winner" in matchup,
      false
    );

    assert.equal(
      "score" in matchup,
      false
    );

    assert.equal(
      result.methodology
        .winnerSelection,
      false
    );

    assert.equal(
      result.methodology
        .scoring,
      "none"
    );
  }
);

// =========================================================
// 16. LIMITACIONES ESPACIALES
// =========================================================

test(
  "declara explícitamente que el matchup no usa datos x/y",
  () => {
    const result =
      buildTacticalMatchupEngine(
        makeTeam({
          id: "A",
          name: "A",
          players: [],
        }),

        makeTeam({
          id: "B",
          name: "B",
          players: [],
        })
      );

    assert.equal(
      result.methodology
        .spatialData,
      false
    );

    assert.ok(
      result.methodology
        .limitations
        .some(
          limitation =>
            /x\/y|espacial|tracking/i.test(
              limitation
            )
        )
    );
  }
);