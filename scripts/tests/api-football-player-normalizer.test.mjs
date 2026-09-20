import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeApiFootballPlayerStats,
  countAvailablePlayerStats,
} from "../lib/api-football-player-normalizer.mjs";

// =========================================================
// 1. JUGADOR REAL CON DATOS
// =========================================================

test(
  "normaliza estadísticas de un jugador que disputó minutos",
  () => {
    const raw = {
      games: {
        minutes: 12,
        position: "D",
        rating: "6.51",
        captain: false,
      },

      shots: {
        total: 0,
        on: 0,
      },

      goals: {
        total: 0,
        conceded: null,
        assists: 0,
        saves: 0,
      },

      passes: {
        total: 13,
        key: 1,
        accuracy: "11",
      },

      tackles: {
        total: 2,
        blocks: 0,
        interceptions: 0,
      },

      duels: {
        total: 3,
        won: 3,
      },

      dribbles: {
        attempts: 0,
        success: 0,
        past: null,
      },

      fouls: {
        drawn: 1,
        committed: 0,
      },

      cards: {
        yellow: 0,
        red: 0,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.equal(
      result.minutos,
      12
    );

    assert.equal(
      result.rating,
      6.51
    );

    assert.equal(
      result.tiros,
      0
    );

    assert.equal(
      result.pases,
      13
    );

    assert.equal(
      result.pases_correctos,
      11
    );

    assert.equal(
      result.precision_pases,
      84.62
    );

    assert.equal(
      result.pases_clave,
      1
    );

    assert.equal(
      result.tackles,
      2
    );

    assert.equal(
      result.duelos,
      3
    );

    assert.equal(
      result.duelos_ganados,
      3
    );

    assert.equal(
      result.duelos_perdidos,
      0
    );

    assert.equal(
      result.faltas_recibidas,
      1
    );

    assert.equal(
      result.amarillas,
      0
    );
  }
);

// =========================================================
// 2. JUGADOR QUE NO ENTRÓ
// =========================================================

test(
  "no convierte en estadísticas reales los ceros de un jugador sin minutos",
  () => {
    const raw = {
      games: {
        minutes: 0,
        position: "F",
        rating: "0",
        captain: false,
      },

      shots: {
        total: 0,
        on: 0,
      },

      goals: {
        total: 0,
        assists: 0,
        saves: 0,
      },

      passes: {
        total: 0,
        key: 0,
        accuracy: "0",
      },

      tackles: {
        total: 0,
        interceptions: 0,
      },

      duels: {
        total: 0,
        won: 0,
      },

      dribbles: {
        attempts: 0,
        success: 0,
      },

      fouls: {
        drawn: 0,
        committed: 0,
      },

      cards: {
        yellow: 0,
        red: 0,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.equal(
      result.minutos,
      0
    );

    assert.equal(
      result.rating,
      null
    );

    assert.equal(
      result.tiros,
      null
    );

    assert.equal(
      result.pases,
      null
    );

    assert.equal(
      result.pases_correctos,
      null
    );

    assert.equal(
      result.duelos,
      null
    );

    assert.equal(
      result.tackles,
      null
    );

    assert.equal(
      result.amarillas,
      null
    );
  }
);

// =========================================================
// 3. CERO REAL EN JUGADOR QUE SÍ JUGÓ
// =========================================================

test(
  "conserva ceros reales cuando el jugador sí disputó minutos",
  () => {
    const raw = {
      games: {
        minutes: 90,
        position: "M",
        rating: "6.8",
      },

      shots: {
        total: 0,
        on: 0,
      },

      goals: {
        total: 0,
        assists: 0,
      },

      passes: {
        total: 50,
        key: 0,
        accuracy: "45",
      },

      tackles: {
        total: 0,
        interceptions: 0,
      },

      duels: {
        total: 0,
        won: 0,
      },

      dribbles: {
        attempts: 0,
        success: 0,
      },

      fouls: {
        drawn: 0,
        committed: 0,
      },

      cards: {
        yellow: 0,
        red: 0,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.equal(
      result.tiros,
      0
    );

    assert.equal(
      result.goles,
      0
    );

    assert.equal(
      result.asistencias,
      0
    );

    assert.equal(
      result.pases_clave,
      0
    );

    assert.equal(
      result.pases,
      50
    );

    assert.equal(
      result.pases_correctos,
      45
    );

    assert.equal(
      result.precision_pases,
      90
    );
  }
);

// =========================================================
// 4. PORTERO
// =========================================================

test(
  "solo asigna atajadas y goles recibidos al portero",
  () => {
    const raw = {
      games: {
        minutes: 90,
        position: "G",
        rating: "7.2",
      },

      goals: {
        total: 0,
        assists: 0,
        saves: 5,
        conceded: 1,
      },

      passes: {
        total: 30,
        accuracy: "26",
      },

      shots: {
        total: 0,
        on: 0,
      },

      tackles: {
        total: 0,
        interceptions: 0,
      },

      duels: {
        total: 1,
        won: 1,
      },

      dribbles: {
        attempts: 0,
        success: 0,
      },

      fouls: {
        drawn: 0,
        committed: 0,
      },

      cards: {
        yellow: 0,
        red: 0,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.equal(
      result.atajadas,
      5
    );

    assert.equal(
      result.goles_recibidos,
      1
    );
  }
);

// =========================================================
// 5. DUELOS PERDIDOS
// =========================================================

test(
  "calcula duelos perdidos cuando ambos datos son conocidos",
  () => {
    const raw = {
      games: {
        minutes: 60,
        position: "M",
      },

      duels: {
        total: 7,
        won: 2,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.equal(
      result.duelos,
      7
    );

    assert.equal(
      result.duelos_ganados,
      2
    );

    assert.equal(
      result.duelos_perdidos,
      5
    );
  }
);

// =========================================================
// 6. RAW STATS
// =========================================================

test(
  "conserva raw_stats",
  () => {
    const raw = {
      games: {
        minutes: 45,
        position: "F",
      },

      shots: {
        total: 2,
        on: 1,
      },
    };

    const result =
      normalizeApiFootballPlayerStats(
        raw
      );

    assert.deepEqual(
      result.raw_stats,
      raw
    );
  }
);

// =========================================================
// 7. COUNT AVAILABLE
// =========================================================

test(
  "countAvailablePlayerStats ignora raw_stats",
  () => {
    const normalized = {
      minutos: 90,
      tiros: 2,
      pases: 50,
      rating: null,

      raw_stats: {
        cualquier:
          "valor",
      },
    };

    assert.equal(
      countAvailablePlayerStats(
        normalized
      ),
      3
    );
  }
);