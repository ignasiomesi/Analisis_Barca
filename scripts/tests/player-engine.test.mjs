import test from "node:test";
import assert from "node:assert/strict";

import {
  analyzePlayerEngine,
  PLAYER_ENGINE_VERSION,
} from "../../src/lib/players/player-engine.ts";

// =========================================================
// HELPERS
// =========================================================

function dateFromIndex(index) {
  const base =
    Date.UTC(
      2026,
      8,
      20,
      12,
      0,
      0
    );

  const date =
    new Date(
      base -
        index *
          24 *
          60 *
          60 *
          1000
    );

  return date.toISOString();
}

function makeRecord({
  fixtureId,
  index = 0,

  playerId = "player-1",
  playerName = "Jugador 1",

  position = "Central Midfield",

  minutes = 90,

  stats = {},

  rawStats = {},
} = {}) {
  return {
    fixtureId:
      fixtureId ??
      `fixture-${index}`,

    date:
      dateFromIndex(
        index
      ),

    playerId,

    playerName,

    position,

    minutes,

    stats: {
      minutos:
        minutes,

      ...stats,
    },

    rawStats,
  };
}

function findPlayer(
  result,
  playerId
) {
  const player =
    result.players.find(
      item =>
        item.player.id ===
        String(playerId)
    );

  assert.ok(
    player,
    `No se encontró jugador ${playerId}`
  );

  return player;
}

// =========================================================
// 1. VERSIÓN
// =========================================================

test(
  "identifica correctamente la versión del Player Engine",
  () => {
    const result =
      analyzePlayerEngine(
        []
      );

    assert.equal(
      result.version,
      PLAYER_ENGINE_VERSION
    );

    assert.equal(
      result.version,
      "player-engine-v1"
    );
  }
);

// =========================================================
// 2. VENTANAS 5 / 10 / 20
// =========================================================

test(
  "construye correctamente las ventanas 5, 10 y 20",
  () => {
    const records = [];

    for (
      let index = 0;
      index < 20;
      index += 1
    ) {
      records.push(
        makeRecord({
          index,

          fixtureId:
            `fixture-${index}`,

          minutes: 90,

          stats: {
            pases: 40,
          },

          rawStats: {
            passes: 40,
          },
        })
      );
    }

    const result =
      analyzePlayerEngine(
        records
      );

    assert.equal(
      result.matchesAnalyzed,
      20
    );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    assert.equal(
      player.windows
        .last5.matches,
      5
    );

    assert.equal(
      player.windows
        .last10.matches,
      10
    );

    assert.equal(
      player.windows
        .last20.matches,
      20
    );

    assert.equal(
      player.windows
        .last5.appearances,
      5
    );

    assert.equal(
      player.windows
        .last10.appearances,
      10
    );

    assert.equal(
      player.windows
        .last20.appearances,
      20
    );

    assert.equal(
      player.windows
        .last5.minutes,
      450
    );

    assert.equal(
      player.windows
        .last10.minutes,
      900
    );

    assert.equal(
      player.windows
        .last20.minutes,
      1800
    );
  }
);

// =========================================================
// 3. MÁXIMO 20 PARTIDOS
// =========================================================

test(
  "ignora fixtures anteriores a los últimos 20",
  () => {
    const records = [];

    for (
      let index = 0;
      index < 21;
      index += 1
    ) {
      records.push(
        makeRecord({
          index,

          fixtureId:
            `fixture-${index}`,

          minutes: 90,

          stats: {
            pases: 10,
          },

          rawStats: {
            passes: 10,
          },
        })
      );
    }

    const result =
      analyzePlayerEngine(
        records
      );

    assert.equal(
      result.matchesAnalyzed,
      20
    );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    assert.equal(
      player.windows
        .last20.minutes,
      1800
    );

    assert.equal(
      player.windows
        .last20.appearances,
      20
    );
  }
);

// =========================================================
// 4. 0 INFERIDO CUANDO LA MÉTRICA EXISTE
// =========================================================

test(
  "infiere 0 para una métrica de evento cuando fue registrada en el mismo fixture",
  () => {
    const target =
      makeRecord({
        fixtureId:
          "fixture-1",

        playerId:
          "target",

        playerName:
          "Target",

        minutes: 90,

        stats: {
          tiros: null,
        },

        rawStats: {},
      });

    /*
     * Este segundo jugador demuestra que
     * shots-total sí estaba siendo registrado
     * por Sportmonks en ese fixture.
     */
    const teammate =
      makeRecord({
        fixtureId:
          "fixture-1",

        playerId:
          "teammate",

        playerName:
          "Teammate",

        minutes: 90,

        stats: {
          tiros: 3,
        },

        rawStats: {
          "shots-total": 3,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          target,
          teammate,
        ]
      );

    const player =
      findPlayer(
        result,
        "target"
      );

    const metric =
      player.windows
        .last5.metrics
        .shotsPer90;

    assert.equal(
      metric.value,
      0
    );

    assert.equal(
      metric.sampleSize,
      1
    );

    assert.equal(
      metric.coveragePct,
      100
    );

    assert.equal(
      metric.exposureMinutes,
      90
    );
  }
);

// =========================================================
// 5. NULL CUANDO LA MÉTRICA NO ESTABA DISPONIBLE
// =========================================================

test(
  "mantiene null cuando la métrica no aparece en ningún jugador del fixture",
  () => {
    const record =
      makeRecord({
        fixtureId:
          "fixture-1",

        minutes: 90,

        stats: {
          pases: 40,
          tiros: null,
        },

        rawStats: {
          passes: 40,
        },
      });

    const result =
      analyzePlayerEngine(
        [record]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const shots =
      player.windows
        .last5.metrics
        .shotsPer90;

    assert.equal(
      shots.value,
      null
    );

    assert.equal(
      shots.sampleSize,
      0
    );

    assert.equal(
      shots.coveragePct,
      null
    );

    assert.equal(
      shots.reliability,
      "unavailable"
    );
  }
);

// =========================================================
// 6. RATIO EMPAREJADO
// =========================================================

test(
  "calcula precisión de pase únicamente con observaciones emparejadas",
  () => {
    const first =
      makeRecord({
        index: 0,

        fixtureId:
          "fixture-1",

        stats: {
          pases: 10,

          pases_correctos:
            8,
        },

        rawStats: {
          passes: 10,

          "accurate-passes":
            8,
        },
      });

    /*
     * Aquí conocemos los pases,
     * pero NO accurate-passes.
     *
     * Como nadie demuestra que
     * accurate-passes estuviera disponible
     * en este fixture, no debe entrar
     * en el denominador del porcentaje.
     */
    const second =
      makeRecord({
        index: 1,

        fixtureId:
          "fixture-2",

        stats: {
          pases: 20,

          pases_correctos:
            null,
        },

        rawStats: {
          passes: 20,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          first,
          second,
        ]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const metric =
      player.windows
        .last5.metrics
        .passAccuracyPct;

    /*
     * Tiene que ser:
     *
     * 8 / 10 = 80%
     *
     * NO:
     *
     * 8 / 30
     */
    assert.equal(
      metric.value,
      80
    );

    assert.equal(
      metric.sampleSize,
      1
    );

    assert.equal(
      metric.coveragePct,
      50
    );

    assert.equal(
      metric.exposureMinutes,
      90
    );

    assert.equal(
      metric.reliability,
      "low_coverage"
    );
  }
);

// =========================================================
// 7. PER90 SOLO CON EXPOSICIÓN CONOCIDA
// =========================================================

test(
  "per90 utiliza solamente minutos donde la métrica es conocida",
  () => {
    const first =
      makeRecord({
        index: 0,

        fixtureId:
          "fixture-1",

        stats: {
          tackles: 2,
        },

        rawStats: {
          tackles: 2,
        },
      });

    const second =
      makeRecord({
        index: 1,

        fixtureId:
          "fixture-2",

        stats: {
          tackles: null,
        },

        rawStats: {
          passes: 10,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          first,
          second,
        ]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const metric =
      player.windows
        .last5.metrics
        .tacklesPer90;

    /*
     * 2 tackles / 90 minutos conocidos.
     */
    assert.equal(
      metric.value,
      2
    );

    assert.equal(
      metric.exposureMinutes,
      90
    );

    assert.equal(
      metric.sampleSize,
      1
    );

    assert.equal(
      metric.coveragePct,
      50
    );
  }
);

// =========================================================
// 8. INFERENCIA 0 TAMBIÉN EN PER90
// =========================================================

test(
  "incluye un cero inferido en la exposición de una métrica por90",
  () => {
    const targetFirst =
      makeRecord({
        index: 0,

        fixtureId:
          "fixture-1",

        playerId:
          "target",

        stats: {
          tackles: 2,
        },

        rawStats: {
          tackles: 2,
        },
      });

    const targetSecond =
      makeRecord({
        index: 1,

        fixtureId:
          "fixture-2",

        playerId:
          "target",

        stats: {
          tackles: null,
        },

        rawStats: {},
      });

    /*
     * Otro jugador demuestra que
     * tackles fue registrado en fixture-2.
     *
     * Por lo tanto target = 0 tackles.
     */
    const teammate =
      makeRecord({
        index: 1,

        fixtureId:
          "fixture-2",

        playerId:
          "teammate",

        stats: {
          tackles: 1,
        },

        rawStats: {
          tackles: 1,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          targetFirst,
          targetSecond,
          teammate,
        ]
      );

    const player =
      findPlayer(
        result,
        "target"
      );

    const metric =
      player.windows
        .last5.metrics
        .tacklesPer90;

    /*
     * 2 tackles / 180 minutos * 90
     * = 1 tackle por90.
     */
    assert.equal(
      metric.value,
      1
    );

    assert.equal(
      metric.exposureMinutes,
      180
    );

    assert.equal(
      metric.sampleSize,
      2
    );

    assert.equal(
      metric.coveragePct,
      100
    );
  }
);

// =========================================================
// 9. CALIDAD DE MUESTRA
// =========================================================

test(
  "clasifica correctamente la calidad de muestra por minutos",
  () => {
    const records = [];

    for (
      let index = 0;
      index < 10;
      index += 1
    ) {
      records.push(
        makeRecord({
          index,

          fixtureId:
            `fixture-${index}`,

          minutes: 90,

          stats: {
            pases: 20,
          },

          rawStats: {
            passes: 20,
          },
        })
      );
    }

    const result =
      analyzePlayerEngine(
        records
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    /*
     * 5 * 90 = 450
     */
    assert.equal(
      player.windows
        .last5.sampleQuality,
      "moderate"
    );

    /*
     * 10 * 90 = 900
     */
    assert.equal(
      player.windows
        .last10.sampleQuality,
      "strong"
    );

    assert.equal(
      player.windows
        .last20.sampleQuality,
      "strong"
    );
  }
);

// =========================================================
// 10. RATING PONDERADO POR MINUTOS
// =========================================================

test(
  "pondera el rating por minutos jugados",
  () => {
    const first =
      makeRecord({
        index: 0,

        fixtureId:
          "fixture-1",

        minutes: 90,

        stats: {
          rating: 8,
        },

        rawStats: {
          rating: 8,
        },
      });

    const second =
      makeRecord({
        index: 1,

        fixtureId:
          "fixture-2",

        minutes: 30,

        stats: {
          rating: 6,
        },

        rawStats: {
          rating: 6,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          first,
          second,
        ]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const rating =
      player.windows
        .last5.metrics
        .rating;

    /*
     * (8*90 + 6*30) / 120
     * = 7.5
     */
    assert.equal(
      rating.value,
      7.5
    );

    assert.equal(
      rating.exposureMinutes,
      120
    );
  }
);

// =========================================================
// 11. DEDUPLICACIÓN
// =========================================================

test(
  "no duplica un jugador dentro del mismo fixture y conserva la observación más completa",
  () => {
    const incomplete =
      makeRecord({
        fixtureId:
          "fixture-1",

        stats: {
          pases: 10,
        },

        rawStats: {
          passes: 10,
        },
      });

    const complete =
      makeRecord({
        fixtureId:
          "fixture-1",

        stats: {
          pases: 10,

          pases_correctos:
            8,
        },

        rawStats: {
          passes: 10,

          "accurate-passes":
            8,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          incomplete,
          complete,
        ]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    assert.equal(
      player.windows
        .last5.appearances,
      1
    );

    assert.equal(
      player.windows
        .last5.minutes,
      90
    );

    assert.equal(
      player.windows
        .last5.metrics
        .passAccuracyPct
        .value,
      80
    );
  }
);

// =========================================================
// 12. TENDENCIA 5 VS 20
// =========================================================

test(
  "detecta una tendencia ascendente en 5 vs 20",
  () => {
    const records = [];

    for (
      let index = 0;
      index < 20;
      index += 1
    ) {
      /*
       * Los últimos 5 tienen 2 tiros.
       * Los 15 anteriores tienen 1.
       */
      const shots =
        index < 5
          ? 2
          : 1;

      records.push(
        makeRecord({
          index,

          fixtureId:
            `fixture-${index}`,

          stats: {
            tiros:
              shots,
          },

          rawStats: {
            "shots-total":
              shots,
          },
        })
      );
    }

    const result =
      analyzePlayerEngine(
        records
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const trend =
      player.trends
        .last5Vs20
        .shotsPer90;

    assert.equal(
      player.windows
        .last5.metrics
        .shotsPer90.value,
      2
    );

    /*
     * 5*2 + 15*1 = 25
     * 25 / 20 partidos = 1.25 por90
     */
    assert.equal(
      player.windows
        .last20.metrics
        .shotsPer90.value,
      1.25
    );

    assert.equal(
      trend.shortValue,
      2
    );

    assert.equal(
      trend.longValue,
      1.25
    );

    assert.equal(
      trend.delta,
      0.75
    );

    assert.equal(
      trend.direction,
      "up"
    );
  }
);

// =========================================================
// 13. TENDENCIA NO DISPONIBLE
// =========================================================

test(
  "marca una tendencia como unavailable cuando no existen datos suficientes",
  () => {
    const record =
      makeRecord({
        fixtureId:
          "fixture-1",

        stats: {
          pases: 40,
        },

        rawStats: {
          passes: 40,
        },
      });

    const result =
      analyzePlayerEngine(
        [record]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    const trend =
      player.trends
        .last5Vs20
        .shotsPer90;

    assert.equal(
      trend.shortValue,
      null
    );

    assert.equal(
      trend.longValue,
      null
    );

    assert.equal(
      trend.direction,
      "unavailable"
    );
  }
);

// =========================================================
// 14. JUGADOR SIN MINUTOS
// =========================================================

test(
  "un jugador convocado sin minutos no genera métricas falsas",
  () => {
    const record =
      makeRecord({
        fixtureId:
          "fixture-1",

        minutes: null,

        stats: {
          minutos: null,
          tiros: null,
          pases: null,
        },

        rawStats: {},
      });

    const result =
      analyzePlayerEngine(
        [record]
      );

    const player =
      findPlayer(
        result,
        "player-1"
      );

    assert.equal(
      player.windows
        .last5.squadEntries,
      1
    );

    assert.equal(
      player.windows
        .last5.appearances,
      0
    );

    assert.equal(
      player.windows
        .last5.minutes,
      0
    );

    assert.equal(
      player.windows
        .last5.sampleQuality,
      "unavailable"
    );

    assert.equal(
      player.windows
        .last5.metrics
        .shotsPer90.value,
      null
    );
  }
);

// =========================================================
// 15. ORDEN POR MINUTOS, NO POR "MEJOR"
// =========================================================

test(
  "ordena jugadores por minutos de muestra en últimos 20",
  () => {
    const playerA =
      makeRecord({
        fixtureId:
          "fixture-1",

        playerId:
          "A",

        playerName:
          "Jugador A",

        minutes: 90,

        stats: {
          rating: 5,
        },

        rawStats: {
          rating: 5,
        },
      });

    const playerB =
      makeRecord({
        fixtureId:
          "fixture-1",

        playerId:
          "B",

        playerName:
          "Jugador B",

        minutes: 30,

        stats: {
          rating: 10,
        },

        rawStats: {
          rating: 10,
        },
      });

    const result =
      analyzePlayerEngine(
        [
          playerB,
          playerA,
        ]
      );

    /*
     * Aunque B tenga rating mayor,
     * A debe aparecer primero porque
     * ordenamos por tamaño de muestra,
     * no por una valoración del jugador.
     */
    assert.equal(
      result.players[0]
        .player.id,
      "A"
    );

    assert.equal(
      result.players[1]
        .player.id,
      "B"
    );
  }
);