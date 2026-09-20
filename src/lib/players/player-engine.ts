export const PLAYER_ENGINE_VERSION =
  "player-engine-v1";

export type PlayerStatValue =
  | number
  | boolean
  | null
  | undefined;

export type PlayerStatBag =
  Record<string, PlayerStatValue>;

export type PlayerEngineRecord = {
  fixtureId: string | number;

  date: string;

  playerId: string | number;

  playerName: string;

  position?: string | null;

  /*
   * Puede venir aquí directamente
   * o dentro de stats.minutos.
   */
  minutes?: number | null;

  /*
   * Estadísticas ya normalizadas por
   * sportmonks-player-normalizer.
   */
  stats: PlayerStatBag;

  /*
   * JSON original de Sportmonks.
   *
   * Es importantísimo para distinguir:
   *
   * 0 = sabemos que no ocurrió
   * null = no sabemos si estaba disponible.
   */
  rawStats?: Record<
    string,
    unknown
  >;
};

export type SampleQuality =
  | "unavailable"
  | "very_low"
  | "low"
  | "moderate"
  | "strong";

export type Reliability =
  | "unavailable"
  | "low_coverage"
  | "sufficient_coverage";

export type PlayerMetric = {
  value: number | null;

  sampleSize: number;

  coveragePct: number | null;

  exposureMinutes: number;

  reliability: Reliability;

  sampleQuality: SampleQuality;
};

export type PlayerWindow = {
  matches: number;

  squadEntries: number;

  appearances: number;

  minutes: number;

  sampleQuality: SampleQuality;

  metrics: {
    rating: PlayerMetric;

    goalsPer90: PlayerMetric;

    assistsPer90: PlayerMetric;

    shotsPer90: PlayerMetric;

    shotsOnTargetPer90:
      PlayerMetric;

    shotAccuracyPct:
      PlayerMetric;

    keyPassesPer90:
      PlayerMetric;

    chancesCreatedPer90:
      PlayerMetric;

    passesPer90:
      PlayerMetric;

    passAccuracyPct:
      PlayerMetric;

    finalThirdPassesPer90:
      PlayerMetric;

    touchesPer90:
      PlayerMetric;

    possessionLostPer90:
      PlayerMetric;

    successfulDribblesPer90:
      PlayerMetric;

    dribbleSuccessPct:
      PlayerMetric;

    duelsPer90:
      PlayerMetric;

    duelWinPct:
      PlayerMetric;

    tacklesPer90:
      PlayerMetric;

    interceptionsPer90:
      PlayerMetric;

    recoveriesPer90:
      PlayerMetric;

    clearancesPer90:
      PlayerMetric;

    foulsPer90:
      PlayerMetric;

    foulsDrawnPer90:
      PlayerMetric;

    yellowCardsPer90:
      PlayerMetric;

    savesPer90:
      PlayerMetric;
  };
};

export type TrendDirection =
  | "up"
  | "down"
  | "stable"
  | "unavailable";

export type PlayerTrend = {
  shortValue: number | null;

  longValue: number | null;

  delta: number | null;

  deltaPct: number | null;

  direction: TrendDirection;
};

export type PlayerAnalysis = {
  player: {
    id: string;

    name: string;

    position: string | null;
  };

  windows: {
    last5: PlayerWindow;

    last10: PlayerWindow;

    last20: PlayerWindow;
  };

  trends: {
    last5Vs20:
      Record<
        string,
        PlayerTrend
      >;

    last10Vs20:
      Record<
        string,
        PlayerTrend
      >;
  };
};

export type PlayerEngineResult = {
  version: string;

  matchesAnalyzed: number;

  players: PlayerAnalysis[];

  methodology: {
    windows: number[];

    sufficientCoveragePct:
      number;

    zeroInference:
      string;

    ratios:
      string;

    per90:
      string;

    sampleQuality:
      Record<
        SampleQuality,
        string
      >;
  };
};

// =========================================================
// CONFIGURACIÓN
// =========================================================

const WINDOWS = [
  5,
  10,
  20,
] as const;

const SUFFICIENT_COVERAGE =
  80;

/*
 * Sportmonks parece omitir algunas
 * estadísticas cuando su valor es 0.
 *
 * Si una métrica aparece para al menos
 * un jugador en ese partido/equipo,
 * consideramos que Sportmonks estaba
 * registrando esa métrica.
 *
 * Para un jugador que sí participó
 * y no tenga esa métrica:
 *
 * null → 0
 *
 * SOLO para métricas de eventos.
 *
 * No hacemos esto con rating,
 * minutos, pases, toques, etc.
 */
const ZERO_INFERENCE_RULES:
  Record<
    string,
    string[]
  > = {
    goles: [
      "goals",
    ],

    asistencias: [
      "assists",
    ],

    tiros: [
      "shots-total",
    ],

    tiros_arco: [
      "shots-on-target",
    ],

    tiros_fuera: [
      "shots-off-target",
    ],

    tiros_bloqueados: [
      "shots-blocked",
      "blocked-shots",
    ],

    grandes_ocasiones_creadas: [
      "big-chances-created",
    ],

    grandes_ocasiones_falladas: [
      "big-chances-missed",
    ],

    ocasiones_creadas: [
      "chances-created",
    ],

    pases_clave: [
      "key-passes",
    ],

    offsides: [
      "offsides",
    ],

    centros: [
      "total-crosses",
    ],

    centros_correctos: [
      "accurate-crosses",
    ],

    posesion_perdida: [
      "possession-lost",
    ],

    desposeido: [
      "dispossessed",
    ],

    intentos_regate: [
      "dribble-attempts",
    ],

    regates_exitosos: [
      "successful-dribbles",
    ],

    superado_regate: [
      "dribbled-past",
    ],

    duelos: [
      "total-duels",
    ],

    duelos_ganados: [
      "duels-won",
    ],

    duelos_perdidos: [
      "duels-lost",
    ],

    duelos_aereos: [
      "aerials",
    ],

    duelos_aereos_ganados: [
      "aeriels-won",
      "aerials-won",
    ],

    duelos_aereos_perdidos: [
      "aeriels-lost",
      "aerials-lost",
    ],

    tackles: [
      "tackles",
    ],

    tackles_ganados: [
      "tackles-won",
    ],

    intercepciones: [
      "interceptions",
    ],

    recuperaciones: [
      "ball-recovery",
    ],

    despejes: [
      "clearances",
    ],

    faltas: [
      "fouls",
    ],

    faltas_recibidas: [
      "fouls-drawn",
    ],

    amarillas: [
      "yellowcards",
      "yellow-cards",
    ],

    rojas: [
      "redcards",
      "red-cards",
    ],

    errores_tiro: [
      "error-lead-to-shot",
    ],

    errores_gol: [
      "error-lead-to-goal",
    ],

    remates_palo: [
      "hit-woodwork",
    ],
  };

// =========================================================
// UTILIDADES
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

function asNumber(
  value: PlayerStatValue
): number | null {
  if (
    typeof value !==
    "number"
  ) {
    return null;
  }

  if (
    !Number.isFinite(
      value
    )
  ) {
    return null;
  }

  return value;
}

function recordMinutes(
  record:
    PlayerEngineRecord
) {
  const direct =
    record.minutes;

  if (
    typeof direct ===
      "number" &&
    Number.isFinite(
      direct
    )
  ) {
    return Math.max(
      0,
      direct
    );
  }

  const fromStats =
    asNumber(
      record.stats.minutos
    );

  if (
    fromStats === null
  ) {
    return null;
  }

  return Math.max(
    0,
    fromStats
  );
}

function fixtureKey(
  record:
    PlayerEngineRecord
) {
  return String(
    record.fixtureId
  );
}

function playerKey(
  record:
    PlayerEngineRecord
) {
  return String(
    record.playerId
  );
}

function validDate(
  value: string
) {
  const time =
    new Date(
      value
    ).getTime();

  return Number.isFinite(
    time
  );
}

// =========================================================
// CALIDAD DE MUESTRA
// =========================================================

function sampleQuality(
  minutes: number
): SampleQuality {
  if (
    minutes <= 0
  ) {
    return "unavailable";
  }

  if (
    minutes < 180
  ) {
    return "very_low";
  }

  if (
    minutes < 450
  ) {
    return "low";
  }

  if (
    minutes < 900
  ) {
    return "moderate";
  }

  return "strong";
}

function reliability(
  value: number | null,
  coveragePct:
    number | null
): Reliability {
  if (
    value === null ||
    coveragePct === null
  ) {
    return "unavailable";
  }

  if (
    coveragePct <
    SUFFICIENT_COVERAGE
  ) {
    return "low_coverage";
  }

  return "sufficient_coverage";
}

// =========================================================
// DEDUPLICACIÓN
// =========================================================

function informationScore(
  record:
    PlayerEngineRecord
) {
  const statsCount =
    Object.values(
      record.stats
    ).filter(
      value =>
        value !== null &&
        value !== undefined
    ).length;

  const rawCount =
    Object.keys(
      record.rawStats ??
      {}
    ).length;

  return (
    statsCount +
    rawCount
  );
}

/*
 * Si por error recibimos dos veces
 * el mismo jugador para el mismo fixture,
 * conservamos la observación más completa.
 */
function deduplicateRecords(
  records:
    PlayerEngineRecord[]
) {
  const map =
    new Map<
      string,
      PlayerEngineRecord
    >();

  for (
    const record
    of records
  ) {
    if (
      !validDate(
        record.date
      )
    ) {
      continue;
    }

    const key =
      `${fixtureKey(
        record
      )}:${playerKey(
        record
      )}`;

    const previous =
      map.get(key);

    if (
      !previous ||
      informationScore(
        record
      ) >
        informationScore(
          previous
        )
    ) {
      map.set(
        key,
        record
      );
    }
  }

  return [
    ...map.values(),
  ];
}

// =========================================================
// DISPONIBILIDAD POR PARTIDO
// =========================================================

function buildFixtureAvailability(
  records:
    PlayerEngineRecord[]
) {
  const map =
    new Map<
      string,
      Set<string>
    >();

  for (
    const record
    of records
  ) {
    const key =
      fixtureKey(
        record
      );

    if (
      !map.has(key)
    ) {
      map.set(
        key,
        new Set()
      );
    }

    const available =
      map.get(key)!;

    for (
      const rawKey
      of Object.keys(
        record.rawStats ??
        {}
      )
    ) {
      available.add(
        rawKey
      );
    }
  }

  return map;
}

// =========================================================
// INFERENCIA 0 VS NULL
// =========================================================

function inferEventZeros(
  record:
    PlayerEngineRecord,
  available:
    Set<string>
): PlayerEngineRecord {
  const minutes =
    recordMinutes(
      record
    );

  /*
   * Si ni siquiera sabemos si jugó,
   * no inferimos nada.
   */
  if (
    minutes === null ||
    minutes <= 0
  ) {
    return record;
  }

  const stats = {
    ...record.stats,
  };

  for (
    const [
      normalizedKey,
      rawAliases,
    ]
    of Object.entries(
      ZERO_INFERENCE_RULES
    )
  ) {
    if (
      asNumber(
        stats[
          normalizedKey
        ]
      ) !== null
    ) {
      continue;
    }

    const metricWasTracked =
      rawAliases.some(
        alias =>
          available.has(
            alias
          )
      );

    if (
      metricWasTracked
    ) {
      stats[
        normalizedKey
      ] = 0;
    }
  }

  /*
   * Ratios emparejados.
   *
   * Si sabemos que hubo pases y
   * "accurate-passes" estaba disponible
   * para ese partido, una ausencia puede
   * representar 0 pases correctos.
   */
  const passes =
    asNumber(
      stats.pases
    );

  if (
    passes !== null &&
    asNumber(
      stats.pases_correctos
    ) === null &&
    available.has(
      "accurate-passes"
    )
  ) {
    stats.pases_correctos =
      0;
  }

  const duels =
    asNumber(
      stats.duelos
    );

  if (
    duels !== null &&
    asNumber(
      stats.duelos_ganados
    ) === null &&
    available.has(
      "duels-won"
    )
  ) {
    stats.duelos_ganados =
      0;
  }

  const dribbles =
    asNumber(
      stats.intentos_regate
    );

  if (
    dribbles !== null &&
    asNumber(
      stats.regates_exitosos
    ) === null &&
    available.has(
      "successful-dribbles"
    )
  ) {
    stats.regates_exitosos =
      0;
  }

  const shots =
    asNumber(
      stats.tiros
    );

  if (
    shots !== null &&
    asNumber(
      stats.tiros_arco
    ) === null &&
    available.has(
      "shots-on-target"
    )
  ) {
    stats.tiros_arco =
      0;
  }

  return {
    ...record,
    stats,
  };
}

// =========================================================
// FIXTURES
// =========================================================

type FixtureInfo = {
  id: string;

  date: string;

  time: number;
};

function getFixtures(
  records:
    PlayerEngineRecord[]
) {
  const map =
    new Map<
      string,
      FixtureInfo
    >();

  for (
    const record
    of records
  ) {
    const id =
      fixtureKey(
        record
      );

    const time =
      new Date(
        record.date
      ).getTime();

    const previous =
      map.get(id);

    if (
      !previous ||
      time >
        previous.time
    ) {
      map.set(
        id,
        {
          id,
          date:
            record.date,
          time,
        }
      );
    }
  }

  return [
    ...map.values(),
  ].sort(
    (a, b) =>
      b.time -
      a.time
  );
}

// =========================================================
// MÉTRICAS
// =========================================================

function unavailableMetric():
  PlayerMetric {
  return {
    value: null,

    sampleSize: 0,

    coveragePct: null,

    exposureMinutes: 0,

    reliability:
      "unavailable",

    sampleQuality:
      "unavailable",
  };
}

function metricResult({
  value,
  sampleSize,
  appearances,
  exposureMinutes,
}: {
  value: number | null;

  sampleSize: number;

  appearances: number;

  exposureMinutes: number;
}): PlayerMetric {
  const coveragePct =
    appearances > 0
      ? round(
          (
            sampleSize /
            appearances
          ) * 100,
          1
        )
      : null;

  const roundedValue =
    value === null
      ? null
      : round(
          value,
          2
        );

  return {
    value:
      roundedValue,

    sampleSize,

    coveragePct,

    exposureMinutes:
      round(
        exposureMinutes,
        2
      ),

    reliability:
      reliability(
        roundedValue,
        coveragePct
      ),

    sampleQuality:
      sampleQuality(
        exposureMinutes
      ),
  };
}

// =========================================================
// PER 90
// =========================================================

function per90Metric(
  records:
    PlayerEngineRecord[],
  key: string,
  appearances: number
): PlayerMetric {
  let total = 0;

  let known = 0;

  let exposureMinutes =
    0;

  for (
    const record
    of records
  ) {
    const minutes =
      recordMinutes(
        record
      );

    if (
      minutes === null ||
      minutes <= 0
    ) {
      continue;
    }

    const value =
      asNumber(
        record.stats[key]
      );

    if (
      value === null
    ) {
      continue;
    }

    total +=
      value;

    known +=
      1;

    exposureMinutes +=
      minutes;
  }

  if (
    exposureMinutes <= 0
  ) {
    return unavailableMetric();
  }

  const value =
    (
      total /
      exposureMinutes
    ) * 90;

  return metricResult({
    value,

    sampleSize:
      known,

    appearances,

    exposureMinutes,
  });
}

// =========================================================
// RATING
// =========================================================

function ratingMetric(
  records:
    PlayerEngineRecord[],
  appearances: number
): PlayerMetric {
  let weighted = 0;

  let exposureMinutes =
    0;

  let known = 0;

  for (
    const record
    of records
  ) {
    const minutes =
      recordMinutes(
        record
      );

    const rating =
      asNumber(
        record.stats.rating
      );

    if (
      minutes === null ||
      minutes <= 0 ||
      rating === null
    ) {
      continue;
    }

    weighted +=
      rating *
      minutes;

    exposureMinutes +=
      minutes;

    known +=
      1;
  }

  if (
    exposureMinutes <= 0
  ) {
    return unavailableMetric();
  }

  return metricResult({
    value:
      weighted /
      exposureMinutes,

    sampleSize:
      known,

    appearances,

    exposureMinutes,
  });
}

// =========================================================
// RATIOS EMPAREJADOS
// =========================================================

function ratioMetric(
  records:
    PlayerEngineRecord[],
  numeratorKey: string,
  denominatorKey: string,
  appearances: number
): PlayerMetric {
  let numeratorTotal =
    0;

  let denominatorTotal =
    0;

  let known = 0;

  let exposureMinutes =
    0;

  for (
    const record
    of records
  ) {
    const minutes =
      recordMinutes(
        record
      );

    if (
      minutes === null ||
      minutes <= 0
    ) {
      continue;
    }

    const numerator =
      asNumber(
        record.stats[
          numeratorKey
        ]
      );

    const denominator =
      asNumber(
        record.stats[
          denominatorKey
        ]
      );

    /*
     * Deben existir AMBOS
     * dentro del mismo partido.
     */
    if (
      numerator === null ||
      denominator === null
    ) {
      continue;
    }

    numeratorTotal +=
      numerator;

    denominatorTotal +=
      denominator;

    known +=
      1;

    exposureMinutes +=
      minutes;
  }

  /*
   * La métrica fue conocida,
   * pero el denominador total fue 0.
   *
   * No podemos calcular porcentaje.
   */
  if (
    known === 0 ||
    denominatorTotal <= 0
  ) {
    return metricResult({
      value: null,

      sampleSize:
        known,

      appearances,

      exposureMinutes,
    });
  }

  return metricResult({
    value:
      (
        numeratorTotal /
        denominatorTotal
      ) * 100,

    sampleSize:
      known,

    appearances,

    exposureMinutes,
  });
}

// =========================================================
// VENTANA DE UN JUGADOR
// =========================================================

function analyzePlayerWindow(
  playerRecords:
    PlayerEngineRecord[],
  matchCount: number
): PlayerWindow {
  const squadEntries =
    playerRecords.length;

  const playedRecords =
    playerRecords.filter(
      record => {
        const minutes =
          recordMinutes(
            record
          );

        return (
          minutes !==
            null &&
          minutes > 0
        );
      }
    );

  const appearances =
    playedRecords.length;

  const minutes =
    playedRecords.reduce(
      (
        total,
        record
      ) =>
        total +
        (
          recordMinutes(
            record
          ) ??
          0
        ),
      0
    );

  return {
    matches:
      matchCount,

    squadEntries,

    appearances,

    minutes,

    sampleQuality:
      sampleQuality(
        minutes
      ),

    metrics: {
      rating:
        ratingMetric(
          playedRecords,
          appearances
        ),

      goalsPer90:
        per90Metric(
          playedRecords,
          "goles",
          appearances
        ),

      assistsPer90:
        per90Metric(
          playedRecords,
          "asistencias",
          appearances
        ),

      shotsPer90:
        per90Metric(
          playedRecords,
          "tiros",
          appearances
        ),

      shotsOnTargetPer90:
        per90Metric(
          playedRecords,
          "tiros_arco",
          appearances
        ),

      shotAccuracyPct:
        ratioMetric(
          playedRecords,
          "tiros_arco",
          "tiros",
          appearances
        ),

      keyPassesPer90:
        per90Metric(
          playedRecords,
          "pases_clave",
          appearances
        ),

      chancesCreatedPer90:
        per90Metric(
          playedRecords,
          "ocasiones_creadas",
          appearances
        ),

      passesPer90:
        per90Metric(
          playedRecords,
          "pases",
          appearances
        ),

      passAccuracyPct:
        ratioMetric(
          playedRecords,
          "pases_correctos",
          "pases",
          appearances
        ),

      finalThirdPassesPer90:
        per90Metric(
          playedRecords,
          "pases_ultimo_tercio",
          appearances
        ),

      touchesPer90:
        per90Metric(
          playedRecords,
          "toques",
          appearances
        ),

      possessionLostPer90:
        per90Metric(
          playedRecords,
          "posesion_perdida",
          appearances
        ),

      successfulDribblesPer90:
        per90Metric(
          playedRecords,
          "regates_exitosos",
          appearances
        ),

      dribbleSuccessPct:
        ratioMetric(
          playedRecords,
          "regates_exitosos",
          "intentos_regate",
          appearances
        ),

      duelsPer90:
        per90Metric(
          playedRecords,
          "duelos",
          appearances
        ),

      duelWinPct:
        ratioMetric(
          playedRecords,
          "duelos_ganados",
          "duelos",
          appearances
        ),

      tacklesPer90:
        per90Metric(
          playedRecords,
          "tackles",
          appearances
        ),

      interceptionsPer90:
        per90Metric(
          playedRecords,
          "intercepciones",
          appearances
        ),

      recoveriesPer90:
        per90Metric(
          playedRecords,
          "recuperaciones",
          appearances
        ),

      clearancesPer90:
        per90Metric(
          playedRecords,
          "despejes",
          appearances
        ),

      foulsPer90:
        per90Metric(
          playedRecords,
          "faltas",
          appearances
        ),

      foulsDrawnPer90:
        per90Metric(
          playedRecords,
          "faltas_recibidas",
          appearances
        ),

      yellowCardsPer90:
        per90Metric(
          playedRecords,
          "amarillas",
          appearances
        ),

      savesPer90:
        per90Metric(
          playedRecords,
          "atajadas",
          appearances
        ),
    },
  };
}

// =========================================================
// TENDENCIAS
// =========================================================

function trend(
  shortMetric:
    PlayerMetric,
  longMetric:
    PlayerMetric
): PlayerTrend {
  const shortValue =
    shortMetric.value;

  const longValue =
    longMetric.value;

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

  const deltaPct =
    longValue !== 0
      ? (
          delta /
          Math.abs(
            longValue
          )
        ) * 100
      : null;

  /*
   * Pequeña zona de estabilidad
   * para no llamar tendencia a
   * diferencias mínimas.
   */
  const threshold =
    Math.max(
      0.05,
      Math.abs(
        longValue
      ) * 0.02
    );

  let direction:
    TrendDirection =
      "stable";

  if (
    delta >
    threshold
  ) {
    direction = "up";
  } else if (
    delta <
    -threshold
  ) {
    direction = "down";
  }

  return {
    shortValue:
      round(
        shortValue,
        2
      ),

    longValue:
      round(
        longValue,
        2
      ),

    delta:
      round(
        delta,
        2
      ),

    deltaPct:
      deltaPct === null
        ? null
        : round(
            deltaPct,
            1
          ),

    direction,
  };
}

const TREND_METRICS = [
  "rating",

  "goalsPer90",

  "assistsPer90",

  "shotsPer90",

  "shotsOnTargetPer90",

  "shotAccuracyPct",

  "keyPassesPer90",

  "chancesCreatedPer90",

  "passesPer90",

  "passAccuracyPct",

  "finalThirdPassesPer90",

  "touchesPer90",

  "possessionLostPer90",

  "successfulDribblesPer90",

  "dribbleSuccessPct",

  "duelsPer90",

  "duelWinPct",

  "tacklesPer90",

  "interceptionsPer90",

  "recoveriesPer90",

  "clearancesPer90",

  "foulsPer90",

  "foulsDrawnPer90",

  "yellowCardsPer90",

  "savesPer90",
] as const;

function buildTrends(
  shortWindow:
    PlayerWindow,
  longWindow:
    PlayerWindow
) {
  const output:
    Record<
      string,
      PlayerTrend
    > = {};

  for (
    const metric
    of TREND_METRICS
  ) {
    output[metric] =
      trend(
        shortWindow
          .metrics[
            metric
          ],

        longWindow
          .metrics[
            metric
          ]
      );
  }

  return output;
}

// =========================================================
// IDENTIDAD DEL JUGADOR
// =========================================================

function latestIdentity(
  records:
    PlayerEngineRecord[]
) {
  const sorted =
    [...records].sort(
      (a, b) =>
        new Date(
          b.date
        ).getTime() -
        new Date(
          a.date
        ).getTime()
    );

  const latest =
    sorted[0];

  const position =
    sorted.find(
      record =>
        Boolean(
          record.position
        )
    )?.position ??
    null;

  return {
    id:
      String(
        latest.playerId
      ),

    name:
      latest.playerName,

    position,
  };
}

// =========================================================
// MOTOR
// =========================================================

export function analyzePlayerEngine(
  input:
    PlayerEngineRecord[]
): PlayerEngineResult {
  const deduplicated =
    deduplicateRecords(
      input
    );

  const availability =
    buildFixtureAvailability(
      deduplicated
    );

  const prepared =
    deduplicated.map(
      record => {
        const fixtureAvailability =
          availability.get(
            fixtureKey(
              record
            )
          ) ??
          new Set<string>();

        return inferEventZeros(
          record,
          fixtureAvailability
        );
      }
    );

  const fixtures =
    getFixtures(
      prepared
    );

  const latestFixtures =
    fixtures.slice(
      0,
      20
    );

  const allowedFixtureIds =
    new Set(
      latestFixtures.map(
        fixture =>
          fixture.id
      )
    );

  const latestRecords =
    prepared.filter(
      record =>
        allowedFixtureIds.has(
          fixtureKey(
            record
          )
        )
    );

  const recordsByPlayer =
    new Map<
      string,
      PlayerEngineRecord[]
    >();

  for (
    const record
    of latestRecords
  ) {
    const id =
      playerKey(
        record
      );

    if (
      !recordsByPlayer.has(
        id
      )
    ) {
      recordsByPlayer.set(
        id,
        []
      );
    }

    recordsByPlayer
      .get(id)!
      .push(
        record
      );
  }

  const fixtureIds5 =
    new Set(
      latestFixtures
        .slice(
          0,
          5
        )
        .map(
          fixture =>
            fixture.id
        )
    );

  const fixtureIds10 =
    new Set(
      latestFixtures
        .slice(
          0,
          10
        )
        .map(
          fixture =>
            fixture.id
        )
    );

  const fixtureIds20 =
    new Set(
      latestFixtures
        .slice(
          0,
          20
        )
        .map(
          fixture =>
            fixture.id
        )
    );

  const players:
    PlayerAnalysis[] = [];

  for (
    const playerRecords
    of recordsByPlayer.values()
  ) {
    const records5 =
      playerRecords.filter(
        record =>
          fixtureIds5.has(
            fixtureKey(
              record
            )
          )
      );

    const records10 =
      playerRecords.filter(
        record =>
          fixtureIds10.has(
            fixtureKey(
              record
            )
          )
      );

    const records20 =
      playerRecords.filter(
        record =>
          fixtureIds20.has(
            fixtureKey(
              record
            )
          )
      );

    const last5 =
      analyzePlayerWindow(
        records5,
        Math.min(
          5,
          latestFixtures.length
        )
      );

    const last10 =
      analyzePlayerWindow(
        records10,
        Math.min(
          10,
          latestFixtures.length
        )
      );

    const last20 =
      analyzePlayerWindow(
        records20,
        Math.min(
          20,
          latestFixtures.length
        )
      );

    players.push({
      player:
        latestIdentity(
          playerRecords
        ),

      windows: {
        last5,

        last10,

        last20,
      },

      trends: {
        last5Vs20:
          buildTrends(
            last5,
            last20
          ),

        last10Vs20:
          buildTrends(
            last10,
            last20
          ),
      },
    });
  }

  /*
   * Orden predeterminado:
   * minutos de los últimos 20.
   *
   * No estamos diciendo quién es
   * "mejor"; solo presentamos primero
   * a quienes tienen mayor muestra.
   */
  players.sort(
    (a, b) =>
      b.windows
        .last20
        .minutes -
      a.windows
        .last20
        .minutes
  );

  return {
    version:
      PLAYER_ENGINE_VERSION,

    matchesAnalyzed:
      latestFixtures.length,

    players,

    methodology: {
      windows: [
        ...WINDOWS,
      ],

      sufficientCoveragePct:
        SUFFICIENT_COVERAGE,

      zeroInference:
        "Una estadística de evento ausente puede convertirse en 0 únicamente cuando el jugador disputó minutos y esa misma métrica estuvo presente en el raw data de algún jugador del mismo partido.",

      ratios:
        "Los porcentajes se calculan con numerador y denominador emparejados dentro de la misma observación. No se suman muestras incompatibles.",

      per90:
        "Las métricas por 90 usan exclusivamente los minutos de partidos donde la métrica es conocida o puede inferirse de forma segura como cero.",

      sampleQuality: {
        unavailable:
          "0 minutos",

        very_low:
          "menos de 180 minutos",

        low:
          "180 a 449 minutos",

        moderate:
          "450 a 899 minutos",

        strong:
          "900 minutos o más",
      },
    },
  };
}