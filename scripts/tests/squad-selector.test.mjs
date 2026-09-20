import test from "node:test";
import assert from "node:assert/strict";

import {
  selectTacticalSquad,
  SQUAD_SELECTOR_VERSION,
} from "../../src/lib/tactics/squad-selector.ts";

// =========================================================
// HELPERS
// =========================================================

function makePlayer({
  id,

  name = id,

  position =
    "Central Midfield",

  minutes5 = 300,

  appearances5 = 4,

  squadEntries5 = 5,

  minutes10 = 600,

  appearances10 = 8,

  squadEntries10 = 10,

  minutes20 = 1200,

  appearances20 = 16,

  squadEntries20 = 20,

  sampleQuality =
    "strong",

  rating = null,

  goals = null,
} = {}) {
  return {
    player: {
      id,
      name,
      position,
    },

    windows: {
      last5: {
        matches: 5,

        squadEntries:
          squadEntries5,

        appearances:
          appearances5,

        minutes:
          minutes5,

        sampleQuality:
          minutes5 > 0
            ? "moderate"
            : "unavailable",

        metrics: {
          rating: {
            value:
              rating,
          },

          goalsPer90: {
            value:
              goals,
          },
        },
      },

      last10: {
        matches: 10,

        squadEntries:
          squadEntries10,

        appearances:
          appearances10,

        minutes:
          minutes10,

        sampleQuality:
          minutes10 >= 450
            ? "moderate"
            : "low",

        metrics: {},
      },

      last20: {
        matches: 20,

        squadEntries:
          squadEntries20,

        appearances:
          appearances20,

        minutes:
          minutes20,

        sampleQuality,

        metrics: {},
      },
    },

    trends: {
      last5Vs20: {},
      last10Vs20: {},
    },
  };
}

function makeSignals(
  player
) {
  return {
    version:
      "player-signals-v1",

    player: {
      id:
        player.player.id,

      name:
        player.player.name,

      position:
        player.player.position,
    },

    signals: [],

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

function run(
  players,
  config = {}
) {
  const signals =
    players.map(
      makeSignals
    );

  return selectTacticalSquad(
    players,
    signals,
    config
  );
}

function selectedIds(
  result
) {
  return result
    .selectedSignals
    .map(
      item =>
        item.player.id
    );
}

function roleResult(
  result,
  role
) {
  const found =
    result.roles.find(
      item =>
        item.role ===
        role
    );

  assert.ok(
    found,
    `No se encontró el rol ${role}`
  );

  return found;
}

// =========================================================
// 1. VERSIÓN
// =========================================================

test(
  "identifica squad-selector-v1",
  () => {
    const result =
      run([]);

    assert.equal(
      result.version,
      SQUAD_SELECTOR_VERSION
    );

    assert.equal(
      result.version,
      "squad-selector-v1"
    );
  }
);

// =========================================================
// 2. PRIORIZA MINUTOS ÚLTIMOS 5
// =========================================================

test(
  "prioriza minutos recientes dentro del mismo rol",
  () => {
    const players = [
      makePlayer({
        id: "A",

        position:
          "Central Midfield",

        minutes5: 200,

        minutes10: 800,

        minutes20: 1500,
      }),

      makePlayer({
        id: "B",

        position:
          "Central Midfield",

        minutes5: 400,

        minutes10: 500,

        minutes20: 900,
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 3. DESEMPATE POR APARICIONES ÚLTIMOS 5
// =========================================================

test(
  "usa apariciones de últimos 5 cuando los minutos recientes empatan",
  () => {
    const players = [
      makePlayer({
        id: "A",

        minutes5: 300,

        appearances5: 3,
      }),

      makePlayer({
        id: "B",

        minutes5: 300,

        appearances5: 5,
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 4. DESEMPATE POR ÚLTIMOS 10
// =========================================================

test(
  "usa minutos de últimos 10 cuando los últimos 5 empatan",
  () => {
    const players = [
      makePlayer({
        id: "A",

        minutes5: 300,

        appearances5: 4,

        minutes10: 500,
      }),

      makePlayer({
        id: "B",

        minutes5: 300,

        appearances5: 4,

        minutes10: 700,
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 5. MÍNIMO DE MINUTOS EN 20
// =========================================================

test(
  "descarta jugadores bajo el mínimo de minutos en últimos 20",
  () => {
    const players = [
      makePlayer({
        id: "A",

        minutes20: 179,
      }),

      makePlayer({
        id: "B",

        minutes20: 180,
      }),
    ];

    const result =
      run(players);

    assert.equal(
      result.totalEligible,
      1
    );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 6. PRESENCIA RECIENTE
// =========================================================

test(
  "descarta por defecto jugadores sin presencia en últimos 5",
  () => {
    const players = [
      makePlayer({
        id: "A",

        minutes20: 1400,

        squadEntries5: 0,

        minutes5: 0,

        appearances5: 0,
      }),

      makePlayer({
        id: "B",

        minutes20: 700,

        squadEntries5: 2,
      }),
    ];

    const result =
      run(players);

    assert.equal(
      result.totalEligible,
      1
    );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 7. PERMITIR SIN PRESENCIA RECIENTE
// =========================================================

test(
  "puede desactivar el requisito de presencia en últimos 5",
  () => {
    const player =
      makePlayer({
        id: "A",

        minutes20: 1000,

        squadEntries5: 0,

        minutes5: 0,

        appearances5: 0,
      });

    const result =
      run(
        [player],
        {
          requireRecentPresence:
            false,
        }
      );

    assert.equal(
      result.totalEligible,
      1
    );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["A"]
    );
  }
);

// =========================================================
// 8. POSICIÓN DESCONOCIDA
// =========================================================

test(
  "excluye automáticamente posiciones que no puede clasificar",
  () => {
    const player =
      makePlayer({
        id: "A",

        position:
          "Posición inventada",
      });

    const result =
      run([player]);

    assert.equal(
      result.totalEligible,
      0
    );

    assert.equal(
      result.totalSelected,
      0
    );
  }
);

// =========================================================
// 9. RESPETA LÍMITE POR ROL
// =========================================================

test(
  "respeta el límite por defecto de tres mediocampistas centrales",
  () => {
    const players = [
      makePlayer({
        id: "A",
        minutes5: 450,
      }),

      makePlayer({
        id: "B",
        minutes5: 400,
      }),

      makePlayer({
        id: "C",
        minutes5: 350,
      }),

      makePlayer({
        id: "D",
        minutes5: 300,
      }),

      makePlayer({
        id: "E",
        minutes5: 250,
      }),
    ];

    const result =
      run(players);

    const midfield =
      roleResult(
        result,
        "central_midfield"
      );

    assert.equal(
      midfield.limit,
      3
    );

    assert.equal(
      midfield.candidates,
      5
    );

    assert.equal(
      midfield.selected.length,
      3
    );

    assert.deepEqual(
      midfield.selected.map(
        candidate =>
          candidate.player.id
      ),
      [
        "A",
        "B",
        "C",
      ]
    );
  }
);

// =========================================================
// 10. OVERRIDE DEL LÍMITE
// =========================================================

test(
  "permite configurar límites distintos por rol",
  () => {
    const players = [
      makePlayer({
        id: "A",
      }),

      makePlayer({
        id: "B",
      }),

      makePlayer({
        id: "C",
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.equal(
      result.totalSelected,
      1
    );

    assert.equal(
      roleResult(
        result,
        "central_midfield"
      ).limit,
      1
    );
  }
);

// =========================================================
// 11. ROLES SEPARADOS
// =========================================================

test(
  "selecciona jugadores independientemente dentro de cada rol",
  () => {
    const players = [
      makePlayer({
        id: "CM-1",

        position:
          "Central Midfield",
      }),

      makePlayer({
        id: "CM-2",

        position:
          "Central Midfield",
      }),

      makePlayer({
        id: "ST-1",

        position:
          "Attacker",
      }),

      makePlayer({
        id: "LB-1",

        position:
          "Left Back",
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,

            attacker: 1,

            left_back: 1,
          },
        }
      );

    assert.equal(
      roleResult(
        result,
        "central_midfield"
      ).selected.length,
      1
    );

    assert.equal(
      roleResult(
        result,
        "attacker"
      ).selected.length,
      1
    );

    assert.equal(
      roleResult(
        result,
        "left_back"
      ).selected.length,
      1
    );

    assert.equal(
      result.totalSelected,
      3
    );
  }
);

// =========================================================
// 12. NO USA RATING PARA SELECCIONAR
// =========================================================

test(
  "no utiliza rating para decidir quién entra",
  () => {
    const players = [
      makePlayer({
        id: "ACTIVO",

        minutes5: 400,

        minutes10: 700,

        rating: 5,
      }),

      makePlayer({
        id: "RATING-ALTO",

        minutes5: 100,

        minutes10: 500,

        rating: 10,
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      [
        "ACTIVO",
      ]
    );
  }
);

// =========================================================
// 13. NO USA GOLES PARA SELECCIONAR
// =========================================================

test(
  "no utiliza goles para decidir quién entra",
  () => {
    const players = [
      makePlayer({
        id: "MAS-ACTIVO",

        position:
          "Attacker",

        minutes5: 400,

        goals: 0,
      }),

      makePlayer({
        id: "MAS-GOLES",

        position:
          "Attacker",

        minutes5: 100,

        goals: 5,
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            attacker: 1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      [
        "MAS-ACTIVO",
      ]
    );
  }
);

// =========================================================
// 14. NECESITA PLAYER SIGNALS
// =========================================================

test(
  "no selecciona un jugador si no existe Player Signals para él",
  () => {
    const playerA =
      makePlayer({
        id: "A",
      });

    const playerB =
      makePlayer({
        id: "B",
      });

    const result =
      selectTacticalSquad(
        [
          playerA,
          playerB,
        ],

        [
          makeSignals(
            playerA
          ),
        ]
      );

    assert.equal(
      result.totalPlayersInput,
      2
    );

    assert.equal(
      result.totalEligible,
      1
    );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["A"]
    );
  }
);

// =========================================================
// 15. ORDEN DETERMINISTA
// =========================================================

test(
  "usa el nombre como último desempate para obtener resultados deterministas",
  () => {
    const players = [
      makePlayer({
        id: "B",

        name:
          "Bruno",
      }),

      makePlayer({
        id: "A",

        name:
          "Andrés",
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["A"]
    );
  }
);

// =========================================================
// 16. CALIDAD DE MUESTRA COMO DESEMPATE
// =========================================================

test(
  "usa calidad de muestra únicamente después de empatar actividad y minutos",
  () => {
    const players = [
      makePlayer({
        id: "LOW",

        minutes5: 300,

        appearances5: 4,

        minutes10: 600,

        appearances10: 8,

        minutes20: 900,

        sampleQuality:
          "low",
      }),

      makePlayer({
        id: "STRONG",

        minutes5: 300,

        appearances5: 4,

        minutes10: 600,

        appearances10: 8,

        minutes20: 900,

        sampleQuality:
          "strong",
      }),
    ];

    const result =
      run(
        players,
        {
          roleLimits: {
            central_midfield:
              1,
          },
        }
      );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["STRONG"]
    );
  }
);

// =========================================================
// 17. CONFIGURAR MINUTOS MÍNIMOS
// =========================================================

test(
  "permite configurar el mínimo de minutos de la ventana de 20",
  () => {
    const players = [
      makePlayer({
        id: "A",

        minutes20: 500,
      }),

      makePlayer({
        id: "B",

        minutes20: 1000,
      }),
    ];

    const result =
      run(
        players,
        {
          minMinutes20:
            900,
        }
      );

    assert.equal(
      result.totalEligible,
      1
    );

    assert.deepEqual(
      selectedIds(
        result
      ),
      ["B"]
    );
  }
);

// =========================================================
// 18. METODOLOGÍA
// =========================================================

test(
  "declara explícitamente que no predice once ni puntúa rendimiento",
  () => {
    const result =
      run([]);

    assert.equal(
      result.methodology
        .startingXiPrediction,
      false
    );

    assert.equal(
      result.methodology
        .performanceScoring,
      "none"
    );

    assert.ok(
      result.methodology
        .rankingBasis
        .some(
          item =>
            /últimos 5/i.test(
              item
            )
        )
    );

    assert.match(
      result.methodology
        .description,
      /no predice el once titular/i
    );
  }
);