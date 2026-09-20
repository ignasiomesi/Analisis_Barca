import type {
  PlayerAnalysis,
  PlayerMetric,
  PlayerTrend,
  PlayerWindow,
  Reliability,
  SampleQuality,
} from "./player-engine";

export const PLAYER_SIGNALS_VERSION =
  "player-signals-v1";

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

export type PlayerSignalsResult = {
  version: string;

  player: {
    id: string;

    name: string;

    position: string | null;
  };

  signals: PlayerSignal[];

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
// API PÚBLICA
// =========================================================

export function buildPlayerSignals(
  player:
    PlayerAnalysis
): PlayerSignalsResult {
  return {
    version:
      PLAYER_SIGNALS_VERSION,

    player: {
      id:
        player.player.id,

      name:
        player.player.name,

      position:
        player.player.position,
    },

    signals:
      SIGNAL_DEFINITIONS.map(
        definition =>
          buildSignal(
            player,
            definition
          )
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