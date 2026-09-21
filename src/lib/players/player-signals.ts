import type {
  PlayerAnalysis,
  PlayerMetric,
  PlayerTrend,
  PlayerWindow,
  Reliability,
  SampleQuality,
  TrendDirection,
} from "./player-engine";

export const PLAYER_SIGNALS_VERSION =
  "player-signals-v1";

// =========================================================
// SIGNALS
// =========================================================

export type PlayerSignalKey =
  | "shooting_threat"
  | "creation"
  | "ball_progression"
  | "possession_security"
  | "dribbling"
  | "duel_strength"
  | "defensive_activity"
  | "discipline"
  | "goalkeeping";

export type PlayerSignalStatus =
  | "available"
  | "partial"
  | "unavailable"
  | "not_applicable";

export type PlayerSignalUnit =
  | "per90"
  | "percentage"
  | "rating";

type MetricKey =
  keyof PlayerWindow["metrics"];

export type SignalMetricSnapshot = {
  metric: MetricKey;

  label: string;

  unit: PlayerSignalUnit;

  last5: PlayerMetric;

  last10: PlayerMetric;

  last20: PlayerMetric;

  trend5Vs20: PlayerTrend;

  trend10Vs20: PlayerTrend;
};

export type PlayerSignalConfidence = {
  reliability: Reliability;

  sampleQuality: SampleQuality;

  minimumCoveragePct:
    number | null;

  availableMetrics: number;

  totalMetrics: number;
};

export type PlayerSignal = {
  key: PlayerSignalKey;

  label: string;

  description: string;

  applicable: boolean;

  status: PlayerSignalStatus;

  primary:
    SignalMetricSnapshot | null;

  supporting:
    SignalMetricSnapshot[];

  confidence:
    PlayerSignalConfidence;
};

// =========================================================
// RESUMEN RECIENTE
// =========================================================

export type PlayerRecentSummaryStatus =
  | "available"
  | "limited"
  | "unavailable";

export type PlayerRecentSummaryWindow =
  | "last5"
  | "last10"
  | "last20";

export type PlayerRecentSummaryHighlight = {
  signalKey: PlayerSignalKey;

  signalLabel: string;

  metric: MetricKey;

  metricLabel: string;

  unit: PlayerSignalUnit;

  window:
    PlayerRecentSummaryWindow;

  recentValue:
    number;

  referenceValue:
    number | null;

  trend:
    TrendDirection;

  text: string;
};

export type PlayerRecentSummary = {
  status:
    PlayerRecentSummaryStatus;

  text: string;

  highlights:
    PlayerRecentSummaryHighlight[];

  coveragePct:
    number | null;

  sampleQuality:
    SampleQuality;

  reliability:
    Reliability;

  methodology: {
    reference:
      "last20";

    maximumHighlights:
      3;

    scoring:
      "none";

    interpretation:
      string;
  };
};

export type PlayerSignalsResult = {
  version: string;

  player: {
    id: string;

    name: string;

    position: string | null;
  };

  signals: PlayerSignal[];

  recentSummary:
    PlayerRecentSummary;

  methodology: {
    scoring:
      "none";

    interpretation: string;

    confidence: string;

    trendMeaning: string;
  };
};

// =========================================================
// METADATA DE MÉTRICAS
// =========================================================

const METRIC_INFO:
  Record<
    MetricKey,
    {
      label: string;

      unit: PlayerSignalUnit;
    }
  > = {
    rating: {
      label:
        "Rating",

      unit:
        "rating",
    },

    goalsPer90: {
      label:
        "Goles por 90",

      unit:
        "per90",
    },

    assistsPer90: {
      label:
        "Asistencias por 90",

      unit:
        "per90",
    },

    shotsPer90: {
      label:
        "Tiros por 90",

      unit:
        "per90",
    },

    shotsOnTargetPer90: {
      label:
        "Tiros al arco por 90",

      unit:
        "per90",
    },

    shotAccuracyPct: {
      label:
        "Precisión de tiro",

      unit:
        "percentage",
    },

    keyPassesPer90: {
      label:
        "Pases clave por 90",

      unit:
        "per90",
    },

    chancesCreatedPer90: {
      label:
        "Ocasiones creadas por 90",

      unit:
        "per90",
    },

    passesPer90: {
      label:
        "Pases por 90",

      unit:
        "per90",
    },

    passAccuracyPct: {
      label:
        "Precisión de pase",

      unit:
        "percentage",
    },

    finalThirdPassesPer90: {
      label:
        "Pases al último tercio por 90",

      unit:
        "per90",
    },

    touchesPer90: {
      label:
        "Toques por 90",

      unit:
        "per90",
    },

    possessionLostPer90: {
      label:
        "Pérdidas de posesión por 90",

      unit:
        "per90",
    },

    successfulDribblesPer90: {
      label:
        "Regates exitosos por 90",

      unit:
        "per90",
    },

    dribbleSuccessPct: {
      label:
        "Éxito en regates",

      unit:
        "percentage",
    },

    duelsPer90: {
      label:
        "Duelos por 90",

      unit:
        "per90",
    },

    duelWinPct: {
      label:
        "Duelos ganados",

      unit:
        "percentage",
    },

    tacklesPer90: {
      label:
        "Tackles por 90",

      unit:
        "per90",
    },

    interceptionsPer90: {
      label:
        "Intercepciones por 90",

      unit:
        "per90",
    },

    recoveriesPer90: {
      label:
        "Recuperaciones por 90",

      unit:
        "per90",
    },

    clearancesPer90: {
      label:
        "Despejes por 90",

      unit:
        "per90",
    },

    foulsPer90: {
      label:
        "Faltas por 90",

      unit:
        "per90",
    },

    foulsDrawnPer90: {
      label:
        "Faltas recibidas por 90",

      unit:
        "per90",
    },

    yellowCardsPer90: {
      label:
        "Amarillas por 90",

      unit:
        "per90",
    },

    savesPer90: {
      label:
        "Atajadas por 90",

      unit:
        "per90",
    },
  };

// =========================================================
// DEFINICIÓN DE SEÑALES
// =========================================================

type SignalDefinition = {
  key: PlayerSignalKey;

  label: string;

  description: string;

  primary:
    MetricKey;

  supporting:
    MetricKey[];

  applicable:
    (
      player:
        PlayerAnalysis
    ) => boolean;
};

function isGoalkeeper(
  player:
    PlayerAnalysis
) {
  const position =
    player.player.position
      ?.toLowerCase() ??
    "";

  return (
    position.includes(
      "goalkeeper"
    ) ||
    position.includes(
      "portero"
    ) ||
    position.includes(
      "arquero"
    )
  );
}

function isFieldPlayer(
  player:
    PlayerAnalysis
) {
  return !isGoalkeeper(
    player
  );
}

const SIGNAL_DEFINITIONS:
  SignalDefinition[] = [
    {
      key:
        "shooting_threat",

      label:
        "Amenaza de tiro",

      description:
        "Volumen y precisión reciente de remate del jugador.",

      primary:
        "shotsPer90",

      supporting: [
        "shotsOnTargetPer90",
        "shotAccuracyPct",
        "goalsPer90",
      ],

      applicable:
        isFieldPlayer,
    },

    {
      key:
        "creation",

      label:
        "Creación",

      description:
        "Participación del jugador en la generación de ocasiones.",

      primary:
        "keyPassesPer90",

      supporting: [
        "chancesCreatedPer90",
        "assistsPer90",
      ],

      applicable:
        isFieldPlayer,
    },

    {
      key:
        "ball_progression",

      label:
        "Progresión",

      description:
        "Participación en la circulación y avance del balón hacia zonas ofensivas.",

      primary:
        "finalThirdPassesPer90",

      supporting: [
        "passesPer90",
        "touchesPer90",
      ],

      applicable:
        () => true,
    },

    {
      key:
        "possession_security",

      label:
        "Seguridad en posesión",

      description:
        "Evidencia sobre precisión de pase y pérdidas de posesión.",

      primary:
        "passAccuracyPct",

      supporting: [
        "possessionLostPer90",
        "passesPer90",
      ],

      applicable:
        () => true,
    },

    {
      key:
        "dribbling",

      label:
        "Regate",

      description:
        "Frecuencia y eficacia de los intentos individuales con balón.",

      primary:
        "successfulDribblesPer90",

      supporting: [
        "dribbleSuccessPct",
      ],

      applicable:
        isFieldPlayer,
    },

    {
      key:
        "duel_strength",

      label:
        "Duelos",

      description:
        "Volumen de duelos y porcentaje de duelos ganados.",

      primary:
        "duelWinPct",

      supporting: [
        "duelsPer90",
      ],

      applicable:
        () => true,
    },

    {
      key:
        "defensive_activity",

      label:
        "Actividad defensiva",

      description:
        "Intervenciones defensivas registradas por el jugador.",

      primary:
        "recoveriesPer90",

      supporting: [
        "tacklesPer90",
        "interceptionsPer90",
        "clearancesPer90",
      ],

      applicable:
        () => true,
    },

    {
      key:
        "discipline",

      label:
        "Disciplina",

      description:
        "Frecuencia de faltas y tarjetas. La tendencia describe movimiento estadístico, no una valoración positiva o negativa.",

      primary:
        "yellowCardsPer90",

      supporting: [
        "foulsPer90",
        "foulsDrawnPer90",
      ],

      applicable:
        () => true,
    },

    {
      key:
        "goalkeeping",

      label:
        "Portería",

      description:
        "Actividad del guardameta basada principalmente en atajadas.",

      primary:
        "savesPer90",

      supporting: [
        "rating",
        "passAccuracyPct",
      ],

      applicable:
        isGoalkeeper,
    },
  ];

// =========================================================
// SNAPSHOTS
// =========================================================

function unavailableTrend():
  PlayerTrend {
  return {
    shortValue: null,

    longValue: null,

    delta: null,

    deltaPct: null,

    direction:
      "unavailable",
  };
}

function metricSnapshot(
  player:
    PlayerAnalysis,
  metric:
    MetricKey
): SignalMetricSnapshot {
  const info =
    METRIC_INFO[
      metric
    ];

  return {
    metric,

    label:
      info.label,

    unit:
      info.unit,

    last5:
      player.windows
        .last5
        .metrics[
          metric
        ],

    last10:
      player.windows
        .last10
        .metrics[
          metric
        ],

    last20:
      player.windows
        .last20
        .metrics[
          metric
        ],

    trend5Vs20:
      player.trends
        .last5Vs20[
          metric
        ] ??
      unavailableTrend(),

    trend10Vs20:
      player.trends
        .last10Vs20[
          metric
        ] ??
      unavailableTrend(),
  };
}

// =========================================================
// STATUS
// =========================================================

function signalStatus(
  applicable:
    boolean,
  metrics:
    SignalMetricSnapshot[]
): PlayerSignalStatus {
  if (!applicable) {
    return "not_applicable";
  }

  const available =
    metrics.filter(
      metric =>
        metric
          .last20
          .value !==
        null
    ).length;

  if (
    available === 0
  ) {
    return "unavailable";
  }

  if (
    available ===
    metrics.length
  ) {
    return "available";
  }

  return "partial";
}

// =========================================================
// CONFIANZA
// =========================================================

function confidence(
  player:
    PlayerAnalysis,
  applicable:
    boolean,
  metrics:
    SignalMetricSnapshot[]
): PlayerSignalConfidence {
  if (!applicable) {
    return {
      reliability:
        "unavailable",

      sampleQuality:
        "unavailable",

      minimumCoveragePct:
        null,

      availableMetrics:
        0,

      totalMetrics:
        metrics.length,
    };
  }

  const available =
    metrics.filter(
      metric =>
        metric
          .last20
          .value !==
        null
    );

  if (
    available.length === 0
  ) {
    return {
      reliability:
        "unavailable",

      sampleQuality:
        player.windows
          .last20
          .sampleQuality,

      minimumCoveragePct:
        null,

      availableMetrics:
        0,

      totalMetrics:
        metrics.length,
    };
  }

  const coverages =
    available
      .map(
        metric =>
          metric
            .last20
            .coveragePct
      )
      .filter(
        (
          value
        ): value is number =>
          value !== null
      );

  const minimumCoveragePct =
    coverages.length > 0
      ? Math.min(
          ...coverages
        )
      : null;

  let reliability:
    Reliability =
      "unavailable";

  if (
    minimumCoveragePct !==
    null
  ) {
    reliability =
      minimumCoveragePct >=
      80
        ? "sufficient_coverage"
        : "low_coverage";
  }

  return {
    reliability,

    sampleQuality:
      player.windows
        .last20
        .sampleQuality,

    minimumCoveragePct,

    availableMetrics:
      available.length,

    totalMetrics:
      metrics.length,
  };
}

// =========================================================
// CONSTRUIR UNA SEÑAL
// =========================================================

function buildSignal(
  player:
    PlayerAnalysis,
  definition:
    SignalDefinition
): PlayerSignal {
  const applicable =
    definition.applicable(
      player
    );

  const primary =
    metricSnapshot(
      player,
      definition.primary
    );

  const supporting =
    definition.supporting.map(
      metric =>
        metricSnapshot(
          player,
          metric
        )
    );

  const allMetrics = [
    primary,
    ...supporting,
  ];

  return {
    key:
      definition.key,

    label:
      definition.label,

    description:
      definition.description,

    applicable,

    status:
      signalStatus(
        applicable,
        allMetrics
      ),

    primary:
      applicable
        ? primary
        : null,

    supporting:
      applicable
        ? supporting
        : [],

    confidence:
      confidence(
        player,
        applicable,
        allMetrics
      ),
  };
}

// =========================================================
// ORDEN CONSERVADOR DE SAMPLE QUALITY
// =========================================================

const SAMPLE_QUALITY_ORDER:
  Record<
    SampleQuality,
    number
  > = {
    unavailable: 0,
    very_low: 1,
    low: 2,
    moderate: 3,
    strong: 4,
  };

// =========================================================
// PRIORIDAD DE SEÑALES PARA RESUMEN
// =========================================================

const FIELD_PLAYER_SUMMARY_PRIORITY:
  PlayerSignalKey[] = [
    "shooting_threat",
    "creation",
    "dribbling",
    "ball_progression",
    "duel_strength",
    "defensive_activity",
    "possession_security",
    "discipline",
  ];

const GOALKEEPER_SUMMARY_PRIORITY:
  PlayerSignalKey[] = [
    "goalkeeping",
    "possession_security",
    "ball_progression",
    "duel_strength",
    "discipline",
  ];

// =========================================================
// FORMATO DE VALORES
// =========================================================

function roundValue(
  value: number,
  decimals:
    number
) {
  const factor =
    10 **
    decimals;

  return (
    Math.round(
      value *
      factor
    ) /
    factor
  );
}

function formatMetricValue(
  value: number,
  unit:
    PlayerSignalUnit
) {
  if (
    unit ===
    "percentage"
  ) {
    return `${roundValue(
      value,
      1
    )}%`;
  }

  if (
    unit ===
    "rating"
  ) {
    return String(
      roundValue(
        value,
        2
      )
    );
  }

  return String(
    roundValue(
      value,
      2
    )
  );
}

// =========================================================
// VENTANA RECIENTE DISPONIBLE
// =========================================================

function chooseRecentWindow(
  snapshot:
    SignalMetricSnapshot
): {
  window:
    PlayerRecentSummaryWindow;

  metric:
    PlayerMetric;

  trend:
    PlayerTrend;
} | null {
  if (
    snapshot
      .last5
      .value !==
    null
  ) {
    return {
      window:
        "last5",

      metric:
        snapshot
          .last5,

      trend:
        snapshot
          .trend5Vs20,
    };
  }

  if (
    snapshot
      .last10
      .value !==
    null
  ) {
    return {
      window:
        "last10",

      metric:
        snapshot
          .last10,

      trend:
        snapshot
          .trend10Vs20,
    };
  }

  if (
    snapshot
      .last20
      .value !==
    null
  ) {
    return {
      window:
        "last20",

      metric:
        snapshot
          .last20,

      trend:
        unavailableTrend(),
    };
  }

  return null;
}

// =========================================================
// TEXTO DE TENDENCIA
// =========================================================

function trendText({
  trend,
  window,
}: {
  trend:
    TrendDirection;

  window:
    PlayerRecentSummaryWindow;
}) {
  if (
    window ===
    "last20"
  ) {
    return (
      "en su referencia de 20 partidos"
    );
  }

  if (
    trend ===
    "up"
  ) {
    return (
      "por encima de su referencia de 20 partidos"
    );
  }

  if (
    trend ===
    "down"
  ) {
    return (
      "por debajo de su referencia de 20 partidos"
    );
  }

  if (
    trend ===
    "stable"
  ) {
    return (
      "estable respecto de su referencia de 20 partidos"
    );
  }

  return (
    "sin una tendencia comparable disponible"
  );
}

// =========================================================
// ETIQUETA DE VENTANA
// =========================================================

function windowLabel(
  window:
    PlayerRecentSummaryWindow
) {
  if (
    window ===
    "last5"
  ) {
    return (
      "últimos 5"
    );
  }

  if (
    window ===
    "last10"
  ) {
    return (
      "últimos 10"
    );
  }

  return (
    "últimos 20"
  );
}

// =========================================================
// TEXTO DE UNA SEÑAL
// =========================================================

function buildHighlight(
  signal:
    PlayerSignal
):
  PlayerRecentSummaryHighlight | null {
  const primary =
    signal.primary;

  if (
    !primary ||
    (
      signal.status !==
        "available" &&
      signal.status !==
        "partial"
    )
  ) {
    return null;
  }

  if (
    primary
      .last20
      .value ===
    null
  ) {
    return null;
  }

  const recent =
    chooseRecentWindow(
      primary
    );

  if (
    !recent ||
    recent
      .metric
      .value ===
      null
  ) {
    return null;
  }

  const recentValue =
    recent
      .metric
      .value;

  const referenceValue =
    primary
      .last20
      .value;

  const recentFormatted =
    formatMetricValue(
      recentValue,
      primary.unit
    );

  const referenceFormatted =
    formatMetricValue(
      referenceValue,
      primary.unit
    );

  const metricName =
    primary.label
      .charAt(0)
      .toLowerCase() +
    primary.label.slice(
      1
    );

  let text =
    `${signal.label}: ${metricName} de ${recentFormatted}`;

  if (
    primary.unit ===
    "per90"
  ) {
    text +=
      " por 90";
  }

  if (
    recent.window ===
    "last20"
  ) {
    text +=
      " en la ventana de 20 partidos.";
  } else {
    text +=
      ` en sus ${windowLabel(
        recent.window
      )}, ${trendText({
        trend:
          recent
            .trend
            .direction,

        window:
          recent.window,
      })}`;

    if (
      recent
        .trend
        .direction !==
      "unavailable"
    ) {
      text +=
        ` (${referenceFormatted}`;

      if (
        primary.unit ===
        "percentage"
      ) {
        text +=
          " en 20";
      } else if (
        primary.unit ===
        "per90"
      ) {
        text +=
          " por 90 en 20";
      } else {
        text +=
          " en 20";
      }

      text +=
        ").";
    } else {
      text +=
        ".";
    }
  }

  return {
    signalKey:
      signal.key,

    signalLabel:
      signal.label,

    metric:
      primary.metric,

    metricLabel:
      primary.label,

    unit:
      primary.unit,

    window:
      recent.window,

    recentValue,

    referenceValue,

    trend:
      recent
        .trend
        .direction,

    text,
  };
}

// =========================================================
// SAMPLE QUALITY CONSERVADORA
// =========================================================

function minimumSampleQuality(
  signals:
    PlayerSignal[]
):
  SampleQuality {
  const available =
    signals.filter(
      signal =>
        signal.status ===
          "available" ||
        signal.status ===
          "partial"
    );

  if (
    available.length ===
    0
  ) {
    return (
      "unavailable"
    );
  }

  let result:
    SampleQuality =
      "strong";

  for (
    const signal
    of available
  ) {
    if (
      SAMPLE_QUALITY_ORDER[
        signal
          .confidence
          .sampleQuality
      ] <
      SAMPLE_QUALITY_ORDER[
        result
      ]
    ) {
      result =
        signal
          .confidence
          .sampleQuality;
    }
  }

  return result;
}

// =========================================================
// COBERTURA CONSERVADORA
// =========================================================

function minimumCoverage(
  signals:
    PlayerSignal[]
) {
  const values =
    signals
      .map(
        signal =>
          signal
            .confidence
            .minimumCoveragePct
      )
      .filter(
        (
          value
        ): value is number =>
          value !==
          null
      );

  if (
    values.length ===
    0
  ) {
    return null;
  }

  return Math.min(
    ...values
  );
}

// =========================================================
// RELIABILITY CONSERVADORA
// =========================================================

function minimumReliability(
  signals:
    PlayerSignal[]
):
  Reliability {
  if (
    signals.length ===
    0
  ) {
    return (
      "unavailable"
    );
  }

  if (
    signals.some(
      signal =>
        signal
          .confidence
          .reliability ===
        "low_coverage"
    )
  ) {
    return (
      "low_coverage"
    );
  }

  if (
    signals.every(
      signal =>
        signal
          .confidence
          .reliability ===
        "sufficient_coverage"
    )
  ) {
    return (
      "sufficient_coverage"
    );
  }

  return (
    "unavailable"
  );
}

// =========================================================
// RESUMEN RECIENTE
// =========================================================

export function buildPlayerRecentSummary(
  player:
    PlayerSignalsResult["player"],
  signals:
    PlayerSignal[]
):
  PlayerRecentSummary {
  const goalkeeper =
    signals.some(
      signal =>
        signal.key ===
          "goalkeeping" &&
        signal.applicable
    );

  const priority =
    goalkeeper
      ? GOALKEEPER_SUMMARY_PRIORITY
      : FIELD_PLAYER_SUMMARY_PRIORITY;

  const signalByKey =
    new Map<
      PlayerSignalKey,
      PlayerSignal
    >(
      signals.map(
        signal => [
          signal.key,
          signal,
        ]
      )
    );

  const selectedSignals:
    PlayerSignal[] =
    [];

  const highlights:
    PlayerRecentSummaryHighlight[] =
    [];

  for (
    const key
    of priority
  ) {
    const signal =
      signalByKey.get(
        key
      );

    if (!signal) {
      continue;
    }

    const highlight =
      buildHighlight(
        signal
      );

    if (!highlight) {
      continue;
    }

    selectedSignals.push(
      signal
    );

    highlights.push(
      highlight
    );

    if (
      highlights.length >=
      3
    ) {
      break;
    }
  }

  if (
    highlights.length ===
    0
  ) {
    return {
      status:
        "unavailable",

      text:
        `No hay suficiente información reciente para construir un resumen estadístico de ${player.name}.`,

      highlights: [],

      coveragePct:
        null,

      sampleQuality:
        "unavailable",

      reliability:
        "unavailable",

      methodology: {
        reference:
          "last20",

        maximumHighlights:
          3,

        scoring:
          "none",

        interpretation:
          "El resumen describe métricas recientes disponibles y no asigna notas ni determina si el jugador está jugando bien o mal.",
      },
    };
  }

  const coveragePct =
    minimumCoverage(
      selectedSignals
    );

  const sampleQuality =
    minimumSampleQuality(
      selectedSignals
    );

  const reliability =
    minimumReliability(
      selectedSignals
    );

  const sampleGood =
    SAMPLE_QUALITY_ORDER[
      sampleQuality
    ] >=
    SAMPLE_QUALITY_ORDER[
      "moderate"
    ];

  const status:
    PlayerRecentSummaryStatus =
    reliability ===
      "sufficient_coverage" &&
    sampleGood
      ? "available"
      : "limited";

  let text =
    highlights
      .map(
        item =>
          item.text
      )
      .join(
        " "
      );

  if (
    status ===
    "limited"
  ) {
    text +=
      " La cobertura o la calidad de muestra es limitada, por lo que la lectura debe interpretarse con cautela.";
  }

  return {
    status,

    text,

    highlights,

    coveragePct,

    sampleQuality,

    reliability,

    methodology: {
      reference:
        "last20",

      maximumHighlights:
        3,

      scoring:
        "none",

      interpretation:
        "El resumen compara métricas recientes con la referencia de 20 partidos cuando existe cobertura suficiente. Las tendencias describen movimiento estadístico y no constituyen una valoración global del jugador.",
    },
  };
}

// =========================================================
// API PÚBLICA
// =========================================================

export function buildPlayerSignals(
  player:
    PlayerAnalysis
): PlayerSignalsResult {
  const signals =
    SIGNAL_DEFINITIONS.map(
      definition =>
        buildSignal(
          player,
          definition
        )
    );

  const playerInfo = {
    id:
      player.player.id,

    name:
      player.player.name,

    position:
      player.player.position,
  };

  return {
    version:
      PLAYER_SIGNALS_VERSION,

    player:
      playerInfo,

    signals,

    recentSummary:
      buildPlayerRecentSummary(
        playerInfo,
        signals
      ),

    methodology: {
      scoring:
        "none",

      interpretation:
        "Las señales organizan evidencia estadística. No generan notas, rankings ni comparaciones automáticas entre jugadores de posiciones diferentes.",

      confidence:
        "La confianza combina la calidad de muestra por minutos del Player Engine y la menor cobertura disponible entre las métricas conocidas de cada señal.",

      trendMeaning:
        "up, down y stable describen únicamente la dirección del dato. Un aumento no implica automáticamente una mejora y una disminución no implica automáticamente un deterioro.",
    },
  };
}

export function buildPlayersSignals(
  players:
    PlayerAnalysis[]
): PlayerSignalsResult[] {
  return players.map(
    player =>
      buildPlayerSignals(
        player
      )
  );
}