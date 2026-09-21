import type {
  PlayerSignal,
  PlayerSignalKey,
  PlayerSignalsResult,
} from "../players/player-signals";

import type {
  Reliability,
  SampleQuality,
  TrendDirection,
} from "../players/player-engine";

export const MATCHUP_ENGINE_VERSION =
  "matchup-engine-v1";

// =========================================================
// ROLES TÁCTICOS
// =========================================================

export type TacticalRole =
  | "goalkeeper"
  | "right_back"
  | "left_back"
  | "centre_back"
  | "defensive_midfield"
  | "central_midfield"
  | "attacking_midfield"
  | "right_wide"
  | "left_wide"
  | "attacker"
  | "unknown";

export type MatchupRelation =
  | "left_wide_vs_right_back"
  | "right_wide_vs_left_back"
  | "attacker_vs_centre_back"
  | "attacking_midfield_vs_defensive_midfield"
  | "attacking_midfield_vs_central_midfield"
  | "central_midfield_vs_defensive_midfield"
  | "central_midfield_vs_central_midfield";

export type MatchupDirection =
  | "team_a_attacking"
  | "team_b_attacking";

export type MatchupEvidenceStatus =
  | "sufficient"
  | "limited"
  | "unavailable";

// =========================================================
// INPUT EQUIPOS
// =========================================================

export type MatchupTeamInput = {
  id: string;

  name: string;

  players: PlayerSignalsResult[];

  roleOverrides?: Record<
    string,
    TacticalRole
  >;
};

// =========================================================
// JUGADOR NORMALIZADO
// =========================================================

export type MatchupPlayer = {
  id: string;

  name: string;

  position: string | null;

  role: TacticalRole;
};

// =========================================================
// EVIDENCIA
// =========================================================

export type MatchupMetricEvidence = {
  signalKey: PlayerSignalKey;

  signalLabel: string;

  status:
    PlayerSignal["status"];

  metric:
    string;

  metricLabel:
    string;

  last5:
    number | null;

  last10:
    number | null;

  last20:
    number | null;

  trend5Vs20:
    TrendDirection;

  trend10Vs20:
    TrendDirection;

  coveragePct:
    number | null;

  sampleQuality:
    SampleQuality;

  reliability:
    Reliability;
};

// =========================================================
// CALIDAD
// =========================================================

export type MatchupSideQuality = {
  availableSignals: number;

  requestedSignals: number;

  minimumCoveragePct:
    number | null;

  sampleQuality:
    SampleQuality;

  reliability:
    Reliability;
};

export type MatchupDataQuality = {
  status:
    MatchupEvidenceStatus;

  attacker:
    MatchupSideQuality;

  defender:
    MatchupSideQuality;
};

// =========================================================
// NARRATIVA DEL CRUCE
// =========================================================

export type MatchupNarrativeStatus =
  | "available"
  | "limited"
  | "unavailable";

export type MatchupNarrative = {
  status:
    MatchupNarrativeStatus;

  headline: string;

  text: string;

  factors: string[];

  coveragePct:
    number | null;

  sampleQuality:
    SampleQuality;

  reliability:
    Reliability;

  reference:
    "last20";

  scoring:
    "none";
};

// =========================================================
// MATCHUP
// =========================================================

export type TacticalMatchup = {
  id: string;

  direction:
    MatchupDirection;

  relation:
    MatchupRelation;

  basis:
    "positional_matchup";

  attacker:
    MatchupPlayer;

  defender:
    MatchupPlayer;

  attackerEvidence:
    MatchupMetricEvidence[];

  defenderEvidence:
    MatchupMetricEvidence[];

  dataQuality:
    MatchupDataQuality;

  narrative:
    MatchupNarrative;

  limitations: string[];
};

// =========================================================
// OUTPUT
// =========================================================

export type TacticalMatchupEngineResult = {
  version: string;

  teams: {
    teamA: {
      id: string;

      name: string;

      players:
        number;
    };

    teamB: {
      id: string;

      name: string;

      players:
        number;
    };
  };

  matchups:
    TacticalMatchup[];

  methodology: {
    basis:
      "positional_matchup";

    spatialData:
      false;

    winnerSelection:
      false;

    scoring:
      "none";

    description:
      string;

    limitations:
      string[];
  };
};

// =========================================================
// NORMALIZACIÓN DE TEXTO
// =========================================================

function normalizeText(
  value:
    string | null | undefined
) {
  return (
    value ??
    ""
  )
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .trim()
    .toLowerCase();
}

// =========================================================
// CLASIFICACIÓN DE POSICIONES
// =========================================================

export function classifyTacticalRole(
  position:
    string | null | undefined
): TacticalRole {
  const normalized =
    normalizeText(
      position
    );

  if (!normalized) {
    return "unknown";
  }

  // -------------------------------------------------------
  // PORTERO
  // -------------------------------------------------------

  if (
    normalized.includes(
      "goalkeeper"
    ) ||
    normalized.includes(
      "keeper"
    ) ||
    normalized.includes(
      "portero"
    ) ||
    normalized.includes(
      "arquero"
    )
  ) {
    return "goalkeeper";
  }

  // -------------------------------------------------------
  // CENTRALES
  // -------------------------------------------------------

  if (
    normalized.includes(
      "centre back"
    ) ||
    normalized.includes(
      "center back"
    ) ||
    normalized.includes(
      "central defender"
    ) ||
    normalized.includes(
      "centre-back"
    ) ||
    normalized.includes(
      "center-back"
    )
  ) {
    return "centre_back";
  }

  // -------------------------------------------------------
  // LATERALES
  // -------------------------------------------------------

  if (
    normalized.includes(
      "right back"
    ) ||
    normalized.includes(
      "right-back"
    ) ||
    normalized.includes(
      "right wing back"
    ) ||
    normalized.includes(
      "right wing-back"
    ) ||
    normalized.includes(
      "right fullback"
    ) ||
    normalized.includes(
      "right full-back"
    )
  ) {
    return "right_back";
  }

  if (
    normalized.includes(
      "left back"
    ) ||
    normalized.includes(
      "left-back"
    ) ||
    normalized.includes(
      "left wing back"
    ) ||
    normalized.includes(
      "left wing-back"
    ) ||
    normalized.includes(
      "left fullback"
    ) ||
    normalized.includes(
      "left full-back"
    )
  ) {
    return "left_back";
  }

  // -------------------------------------------------------
  // MEDIOCENTRO DEFENSIVO
  // -------------------------------------------------------

  if (
    normalized.includes(
      "defensive midfield"
    ) ||
    normalized.includes(
      "defensive midfielder"
    ) ||
    normalized.includes(
      "holding midfield"
    ) ||
    normalized.includes(
      "holding midfielder"
    )
  ) {
    return "defensive_midfield";
  }

  // -------------------------------------------------------
  // MEDIAPUNTA
  // -------------------------------------------------------

  if (
    normalized.includes(
      "attacking midfield"
    ) ||
    normalized.includes(
      "attacking midfielder"
    ) ||
    normalized.includes(
      "offensive midfield"
    ) ||
    normalized.includes(
      "number 10"
    )
  ) {
    return "attacking_midfield";
  }

  // -------------------------------------------------------
  // BANDAS
  // -------------------------------------------------------

  if (
    normalized.includes(
      "right midfield"
    ) ||
    normalized.includes(
      "right winger"
    ) ||
    normalized.includes(
      "right wing"
    ) ||
    normalized.includes(
      "right forward"
    )
  ) {
    return "right_wide";
  }

  if (
    normalized.includes(
      "left midfield"
    ) ||
    normalized.includes(
      "left winger"
    ) ||
    normalized.includes(
      "left wing"
    ) ||
    normalized.includes(
      "left forward"
    )
  ) {
    return "left_wide";
  }

  // -------------------------------------------------------
  // DELANTERO
  // -------------------------------------------------------

  if (
    normalized ===
      "attacker" ||
    normalized.includes(
      "striker"
    ) ||
    normalized.includes(
      "centre forward"
    ) ||
    normalized.includes(
      "center forward"
    ) ||
    normalized.includes(
      "centre-forward"
    ) ||
    normalized.includes(
      "center-forward"
    ) ||
    normalized.includes(
      "second striker"
    ) ||
    normalized ===
      "forward"
  ) {
    return "attacker";
  }

  // -------------------------------------------------------
  // MEDIOCAMPISTA CENTRAL
  // -------------------------------------------------------

  if (
    normalized.includes(
      "central midfield"
    ) ||
    normalized.includes(
      "central midfielder"
    ) ||
    normalized ===
      "midfielder" ||
    normalized ===
      "midfield"
  ) {
    return "central_midfield";
  }

  return "unknown";
}

// =========================================================
// RESOLVER ROL TÁCTICO
// =========================================================

function resolveTacticalRole(
  player:
    PlayerSignalsResult,
  roleOverrides:
    Record<
      string,
      TacticalRole
    > = {}
):
  TacticalRole {
  const override =
    roleOverrides[
      player.player.id
    ];

  if (
    override &&
    override !==
      "unknown"
  ) {
    return override;
  }

  return classifyTacticalRole(
    player.player.position
  );
}

// =========================================================
// DEFINICIÓN DE MATCHUPS
// =========================================================

type MatchupRule = {
  relation:
    MatchupRelation;

  attackerRole:
    TacticalRole;

  defenderRole:
    TacticalRole;

  attackerSignals:
    PlayerSignalKey[];

  defenderSignals:
    PlayerSignalKey[];
};

const MATCHUP_RULES:
  MatchupRule[] = [
    {
      relation:
        "left_wide_vs_right_back",

      attackerRole:
        "left_wide",

      defenderRole:
        "right_back",

      attackerSignals: [
        "dribbling",
        "creation",
        "shooting_threat",
      ],

      defenderSignals: [
        "duel_strength",
        "defensive_activity",
        "discipline",
      ],
    },

    {
      relation:
        "right_wide_vs_left_back",

      attackerRole:
        "right_wide",

      defenderRole:
        "left_back",

      attackerSignals: [
        "dribbling",
        "creation",
        "shooting_threat",
      ],

      defenderSignals: [
        "duel_strength",
        "defensive_activity",
        "discipline",
      ],
    },

    {
      relation:
        "attacker_vs_centre_back",

      attackerRole:
        "attacker",

      defenderRole:
        "centre_back",

      attackerSignals: [
        "shooting_threat",
        "creation",
        "duel_strength",
      ],

      defenderSignals: [
        "duel_strength",
        "defensive_activity",
        "discipline",
      ],
    },

    {
      relation:
        "attacking_midfield_vs_defensive_midfield",

      attackerRole:
        "attacking_midfield",

      defenderRole:
        "defensive_midfield",

      attackerSignals: [
        "creation",
        "ball_progression",
        "dribbling",
        "shooting_threat",
      ],

      defenderSignals: [
        "defensive_activity",
        "duel_strength",
        "discipline",
      ],
    },

    {
      relation:
        "attacking_midfield_vs_central_midfield",

      attackerRole:
        "attacking_midfield",

      defenderRole:
        "central_midfield",

      attackerSignals: [
        "creation",
        "ball_progression",
        "dribbling",
      ],

      defenderSignals: [
        "defensive_activity",
        "duel_strength",
        "possession_security",
      ],
    },

    {
      relation:
        "central_midfield_vs_defensive_midfield",

      attackerRole:
        "central_midfield",

      defenderRole:
        "defensive_midfield",

      attackerSignals: [
        "ball_progression",
        "creation",
        "possession_security",
      ],

      defenderSignals: [
        "defensive_activity",
        "duel_strength",
        "possession_security",
      ],
    },

    {
      relation:
        "central_midfield_vs_central_midfield",

      attackerRole:
        "central_midfield",

      defenderRole:
        "central_midfield",

      attackerSignals: [
        "ball_progression",
        "creation",
        "possession_security",
      ],

      defenderSignals: [
        "defensive_activity",
        "duel_strength",
        "possession_security",
      ],
    },
  ];

// =========================================================
// CONVERSIÓN PLAYER
// =========================================================

function toMatchupPlayer(
  player:
    PlayerSignalsResult,
  roleOverrides:
    Record<
      string,
      TacticalRole
    > = {}
): MatchupPlayer {
  return {
    id:
      player.player.id,

    name:
      player.player.name,

    position:
      player.player.position,

    role:
      resolveTacticalRole(
        player,
        roleOverrides
      ),
  };
}

// =========================================================
// ENCONTRAR SIGNAL
// =========================================================

function findSignal(
  player:
    PlayerSignalsResult,
  key:
    PlayerSignalKey
) {
  return (
    player.signals.find(
      signal =>
        signal.key ===
        key
    ) ??
    null
  );
}

// =========================================================
// CONVERTIR SIGNAL → EVIDENCIA
// =========================================================

function signalToEvidence(
  signal:
    PlayerSignal | null
):
  MatchupMetricEvidence | null {
  if (!signal) {
    return null;
  }

  if (
    signal.status ===
      "not_applicable" ||
    signal.status ===
      "unavailable"
  ) {
    return null;
  }

  const primary =
    signal.primary;

  if (!primary) {
    return null;
  }

  if (
    primary.last20.value ===
    null
  ) {
    return null;
  }

  return {
    signalKey:
      signal.key,

    signalLabel:
      signal.label,

    status:
      signal.status,

    metric:
      String(
        primary.metric
      ),

    metricLabel:
      primary.label,

    last5:
      primary.last5.value,

    last10:
      primary.last10.value,

    last20:
      primary.last20.value,

    trend5Vs20:
      primary
        .trend5Vs20
        .direction,

    trend10Vs20:
      primary
        .trend10Vs20
        .direction,

    coveragePct:
      signal.confidence
        .minimumCoveragePct,

    sampleQuality:
      signal.confidence
        .sampleQuality,

    reliability:
      signal.confidence
        .reliability,
  };
}

// =========================================================
// EXTRAER EVIDENCIA
// =========================================================

function extractEvidence(
  player:
    PlayerSignalsResult,
  keys:
    PlayerSignalKey[]
) {
  const output:
    MatchupMetricEvidence[] =
    [];

  for (
    const key
    of keys
  ) {
    const signal =
      findSignal(
        player,
        key
      );

    const evidence =
      signalToEvidence(
        signal
      );

    if (evidence) {
      output.push(
        evidence
      );
    }
  }

  return output;
}

// =========================================================
// SAMPLE QUALITY CONSERVADORA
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

function minimumSampleQuality(
  evidence:
    MatchupMetricEvidence[]
): SampleQuality {
  if (
    evidence.length ===
    0
  ) {
    return "unavailable";
  }

  let result:
    SampleQuality =
      "strong";

  for (
    const item
    of evidence
  ) {
    if (
      SAMPLE_QUALITY_ORDER[
        item.sampleQuality
      ] <
      SAMPLE_QUALITY_ORDER[
        result
      ]
    ) {
      result =
        item.sampleQuality;
    }
  }

  return result;
}

// =========================================================
// COBERTURA CONSERVADORA
// =========================================================

function minimumCoverage(
  evidence:
    MatchupMetricEvidence[]
) {
  const values =
    evidence
      .map(
        item =>
          item.coveragePct
      )
      .filter(
        (
          value
        ): value is number =>
          value !== null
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

function conservativeReliability(
  evidence:
    MatchupMetricEvidence[]
): Reliability {
  if (
    evidence.length ===
    0
  ) {
    return "unavailable";
  }

  if (
    evidence.some(
      item =>
        item.reliability ===
        "low_coverage"
    )
  ) {
    return "low_coverage";
  }

  if (
    evidence.every(
      item =>
        item.reliability ===
        "sufficient_coverage"
    )
  ) {
    return "sufficient_coverage";
  }

  return "unavailable";
}

// =========================================================
// CALIDAD DE UN LADO
// =========================================================

function sideQuality(
  evidence:
    MatchupMetricEvidence[],
  requestedSignals:
    number
): MatchupSideQuality {
  return {
    availableSignals:
      evidence.length,

    requestedSignals,

    minimumCoveragePct:
      minimumCoverage(
        evidence
      ),

    sampleQuality:
      minimumSampleQuality(
        evidence
      ),

    reliability:
      conservativeReliability(
        evidence
      ),
  };
}

// =========================================================
// CALIDAD TOTAL DEL MATCHUP
// =========================================================

function matchupQualityStatus(
  attacker:
    MatchupSideQuality,
  defender:
    MatchupSideQuality
):
  MatchupEvidenceStatus {
  if (
    attacker.availableSignals ===
      0 ||
    defender.availableSignals ===
      0
  ) {
    return "unavailable";
  }

  const attackerSampleGood =
    SAMPLE_QUALITY_ORDER[
      attacker.sampleQuality
    ] >=
    SAMPLE_QUALITY_ORDER[
      "moderate"
    ];

  const defenderSampleGood =
    SAMPLE_QUALITY_ORDER[
      defender.sampleQuality
    ] >=
    SAMPLE_QUALITY_ORDER[
      "moderate"
    ];

  const attackerComplete =
    attacker.availableSignals ===
    attacker.requestedSignals;

  const defenderComplete =
    defender.availableSignals ===
    defender.requestedSignals;

  if (
    attackerComplete &&
    defenderComplete &&
    attacker.reliability ===
      "sufficient_coverage" &&
    defender.reliability ===
      "sufficient_coverage" &&
    attackerSampleGood &&
    defenderSampleGood
  ) {
    return "sufficient";
  }

  return "limited";
}

// =========================================================
// LIMITACIONES
// =========================================================

function buildLimitations(
  attackerRole:
    TacticalRole,
  defenderRole:
    TacticalRole
) {
  const limitations = [
    "El matchup se infiere por roles tácticos registrados, no por coordenadas x/y ni tracking espacial.",
    "Las tendencias describen cambios estadísticos y no implican automáticamente mejora o deterioro.",
    "El motor no selecciona un ganador del enfrentamiento.",
  ];

  if (
    attackerRole ===
      "unknown" ||
    defenderRole ===
      "unknown"
  ) {
    limitations.push(
      "Al menos una posición no pudo clasificarse con precisión."
    );
  }

  return limitations;
}

// =========================================================
// ID ESTABLE
// =========================================================

function matchupId(
  direction:
    MatchupDirection,
  relation:
    MatchupRelation,
  attackerId:
    string,
  defenderId:
    string
) {
  return [
    direction,
    relation,
    attackerId,
    defenderId,
  ].join(":");
}

// =========================================================
// FORMATO DE NARRATIVA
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

function formatEvidenceValue(
  evidence:
    MatchupMetricEvidence,
  value:
    number
) {
  /*
   * En el Matchup Engine las métricas primarias
   * actuales son porcentajes o métricas por 90.
   *
   * Mantenemos soporte para rating por si en una
   * versión futura entra como evidencia primaria.
   */
  if (
    evidence.metric ===
      "rating"
  ) {
    return String(
      roundValue(
        value,
        2
      )
    );
  }

  if (
    /Pct$/u.test(
      evidence.metric
    )
  ) {
    return `${roundValue(
      value,
      1
    )}%`;
  }

  return `${roundValue(
    value,
    2
  )} por 90`;
}

function lowerFirst(
  value: string
) {
  if (!value) {
    return value;
  }

  return (
    value
      .charAt(0)
      .toLowerCase() +
    value.slice(
      1
    )
  );
}

// =========================================================
// PUNTO RECIENTE DE EVIDENCIA
// =========================================================

function recentEvidencePoint(
  evidence:
    MatchupMetricEvidence
): {
  window:
    5 | 10 | 20;

  value:
    number;

  trend:
    TrendDirection;
} | null {
  if (
    evidence.last5 !==
    null
  ) {
    return {
      window: 5,

      value:
        evidence.last5,

      trend:
        evidence
          .trend5Vs20,
    };
  }

  if (
    evidence.last10 !==
    null
  ) {
    return {
      window: 10,

      value:
        evidence.last10,

      trend:
        evidence
          .trend10Vs20,
    };
  }

  if (
    evidence.last20 !==
    null
  ) {
    return {
      window: 20,

      value:
        evidence.last20,

      trend:
        "unavailable",
    };
  }

  return null;
}

// =========================================================
// TEXTO DE TENDENCIA
// =========================================================

function evidenceTrendText(
  trend:
    TrendDirection
) {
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
    "sin tendencia reciente comparable"
  );
}

// =========================================================
// FACTOR NARRATIVO
// =========================================================

function buildEvidenceFactor(
  player:
    MatchupPlayer,
  evidence:
    MatchupMetricEvidence
) {
  const recent =
    recentEvidencePoint(
      evidence
    );

  if (!recent) {
    return null;
  }

  const metricLabel =
    lowerFirst(
      evidence.metricLabel
    );

  const value =
    formatEvidenceValue(
      evidence,
      recent.value
    );

  if (
    recent.window ===
    20
  ) {
    return (
      `${player.name}: ${evidence.signalLabel.toLowerCase()} con ${metricLabel} de ${value} en la referencia de 20 partidos.`
    );
  }

  return (
    `${player.name}: ${evidence.signalLabel.toLowerCase()} con ${metricLabel} de ${value} en sus últimos ${recent.window}, ${evidenceTrendText(recent.trend)}.`
  );
}

// =========================================================
// ETIQUETA DEL TIPO DE CRUCE
// =========================================================

function relationLabel(
  relation:
    MatchupRelation
) {
  switch (
    relation
  ) {
    case "left_wide_vs_right_back":
      return (
        "extremo izquierdo vs lateral derecho"
      );

    case "right_wide_vs_left_back":
      return (
        "extremo derecho vs lateral izquierdo"
      );

    case "attacker_vs_centre_back":
      return (
        "delantero vs defensa central"
      );

    case "attacking_midfield_vs_defensive_midfield":
      return (
        "mediapunta vs mediocentro defensivo"
      );

    case "attacking_midfield_vs_central_midfield":
      return (
        "mediapunta vs mediocampista central"
      );

    case "central_midfield_vs_defensive_midfield":
      return (
        "mediocampista central vs mediocentro defensivo"
      );

    case "central_midfield_vs_central_midfield":
      return (
        "mediocampista central vs mediocampista central"
      );
  }
}

// =========================================================
// INTERPRETACIÓN TÁCTICA DEL TIPO DE CRUCE
// =========================================================

function relationInterpretation(
  relation:
    MatchupRelation
) {
  switch (
    relation
  ) {
    case "left_wide_vs_right_back":
    case "right_wide_vs_left_back":
      return (
        "Por los roles registrados, este cruce podría concentrar situaciones de uno contra uno, progresión por banda y acciones de creación o remate."
      );

    case "attacker_vs_centre_back":
      return (
        "Por los roles registrados, este cruce podría ser relevante en situaciones de remate, disputa directa y defensa del área."
      );

    case "attacking_midfield_vs_defensive_midfield":
      return (
        "Por los roles registrados, este cruce podría influir en la recepción entre líneas, la progresión central y la recuperación del balón."
      );

    case "attacking_midfield_vs_central_midfield":
      return (
        "Por los roles registrados, este cruce podría influir en la creación entre líneas, la progresión y la presión en zonas interiores."
      );

    case "central_midfield_vs_defensive_midfield":
      return (
        "Por los roles registrados, este cruce podría influir en la circulación, la progresión hacia el último tercio y la recuperación en el centro."
      );

    case "central_midfield_vs_central_midfield":
      return (
        "Por los roles registrados, este cruce podría influir en el control de la posesión, la progresión y la actividad defensiva en el mediocampo."
      );
  }
}

// =========================================================
// CALIDAD CONSERVADORA DE LA NARRATIVA
// =========================================================

function narrativeSampleQuality(
  attacker:
    MatchupSideQuality,
  defender:
    MatchupSideQuality
):
  SampleQuality {
  return (
    SAMPLE_QUALITY_ORDER[
      attacker.sampleQuality
    ] <=
    SAMPLE_QUALITY_ORDER[
      defender.sampleQuality
    ]
      ? attacker.sampleQuality
      : defender.sampleQuality
  );
}

function narrativeCoverage(
  attacker:
    MatchupSideQuality,
  defender:
    MatchupSideQuality
) {
  const values = [
    attacker
      .minimumCoveragePct,

    defender
      .minimumCoveragePct,
  ].filter(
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

function narrativeReliability(
  attacker:
    MatchupSideQuality,
  defender:
    MatchupSideQuality
):
  Reliability {
  if (
    attacker.reliability ===
      "low_coverage" ||
    defender.reliability ===
      "low_coverage"
  ) {
    return (
      "low_coverage"
    );
  }

  if (
    attacker.reliability ===
      "sufficient_coverage" &&
    defender.reliability ===
      "sufficient_coverage"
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
// LECTURA AUTOMÁTICA DEL CRUCE
// =========================================================

export function buildMatchupNarrative({
  relation,
  attacker,
  defender,
  attackerEvidence,
  defenderEvidence,
  dataQuality,
}: {
  relation:
    MatchupRelation;

  attacker:
    MatchupPlayer;

  defender:
    MatchupPlayer;

  attackerEvidence:
    MatchupMetricEvidence[];

  defenderEvidence:
    MatchupMetricEvidence[];

  dataQuality:
    MatchupDataQuality;
}):
  MatchupNarrative {
  const headline =
    `${attacker.name} vs ${defender.name} · ${relationLabel(relation)}`;

  const sampleQuality =
    narrativeSampleQuality(
      dataQuality.attacker,
      dataQuality.defender
    );

  const coveragePct =
    narrativeCoverage(
      dataQuality.attacker,
      dataQuality.defender
    );

  const reliability =
    narrativeReliability(
      dataQuality.attacker,
      dataQuality.defender
    );

  if (
    dataQuality.status ===
      "unavailable"
  ) {
    return {
      status:
        "unavailable",

      headline,

      text:
        `No hay suficiente evidencia estadística de ambos jugadores para construir una lectura reciente del cruce entre ${attacker.name} y ${defender.name}.`,

      factors: [],

      coveragePct,

      sampleQuality,

      reliability,

      reference:
        "last20",

      scoring:
        "none",
    };
  }

  /*
   * Mostramos como máximo dos factores de cada jugador.
   *
   * No buscamos "la mejor" señal ni calculamos scores.
   * Conservamos el orden definido por la regla táctica.
   */
  const attackerFactors =
    attackerEvidence
      .slice(
        0,
        2
      )
      .map(
        evidence =>
          buildEvidenceFactor(
            attacker,
            evidence
          )
      )
      .filter(
        (
          value
        ): value is string =>
          value !==
          null
      );

  const defenderFactors =
    defenderEvidence
      .slice(
        0,
        2
      )
      .map(
        evidence =>
          buildEvidenceFactor(
            defender,
            evidence
          )
      )
      .filter(
        (
          value
        ): value is string =>
          value !==
          null
      );

  const factors = [
    ...attackerFactors,
    ...defenderFactors,
  ];

  let text =
    factors.join(
      " "
    );

  if (text) {
    text +=
      " ";
  }

  text +=
    relationInterpretation(
      relation
    );

  if (
    dataQuality.status ===
      "limited"
  ) {
    text +=
      " La cobertura o la calidad de muestra es limitada, por lo que esta lectura debe interpretarse con cautela.";
  }

  return {
    status:
      dataQuality.status ===
        "sufficient"
        ? "available"
        : "limited",

    headline,

    text,

    factors,

    coveragePct,

    sampleQuality,

    reliability,

    reference:
      "last20",

    scoring:
      "none",
  };
}

// =========================================================
// CREAR UN MATCHUP
// =========================================================

function buildMatchup({
  direction,
  rule,
  attacker,
  defender,
  attackerRoleOverrides,
  defenderRoleOverrides,
}: {
  direction:
    MatchupDirection;

  rule:
    MatchupRule;

  attacker:
    PlayerSignalsResult;

  defender:
    PlayerSignalsResult;

  attackerRoleOverrides?:
    Record<
      string,
      TacticalRole
    >;

  defenderRoleOverrides?:
    Record<
      string,
      TacticalRole
    >;
}):
  TacticalMatchup {
  const attackerEvidence =
    extractEvidence(
      attacker,
      rule.attackerSignals
    );

  const defenderEvidence =
    extractEvidence(
      defender,
      rule.defenderSignals
    );

  const attackerQuality =
    sideQuality(
      attackerEvidence,
      rule
        .attackerSignals
        .length
    );

  const defenderQuality =
    sideQuality(
      defenderEvidence,
      rule
        .defenderSignals
        .length
    );

  const attackerPlayer =
    toMatchupPlayer(
      attacker,
      attackerRoleOverrides
    );

  const defenderPlayer =
    toMatchupPlayer(
      defender,
      defenderRoleOverrides
    );

  const dataQuality:
    MatchupDataQuality = {
      status:
        matchupQualityStatus(
          attackerQuality,
          defenderQuality
        ),

      attacker:
        attackerQuality,

      defender:
        defenderQuality,
    };

  const narrative =
    buildMatchupNarrative({
      relation:
        rule.relation,

      attacker:
        attackerPlayer,

      defender:
        defenderPlayer,

      attackerEvidence,

      defenderEvidence,

      dataQuality,
    });

  return {
    id:
      matchupId(
        direction,
        rule.relation,
        attackerPlayer.id,
        defenderPlayer.id
      ),

    direction,

    relation:
      rule.relation,

    basis:
      "positional_matchup",

    attacker:
      attackerPlayer,

    defender:
      defenderPlayer,

    attackerEvidence,

    defenderEvidence,

    dataQuality,

    narrative,

    limitations:
      buildLimitations(
        attackerPlayer.role,
        defenderPlayer.role
      ),
  };
}

// =========================================================
// MATCHUPS DIRECCIONALES
// =========================================================

function buildDirectionalMatchups({
  attackingTeam,
  defendingTeam,
  direction,
}: {
  attackingTeam:
    MatchupTeamInput;

  defendingTeam:
    MatchupTeamInput;

  direction:
    MatchupDirection;
}) {
  const output:
    TacticalMatchup[] =
    [];

  for (
    const rule
    of MATCHUP_RULES
  ) {
    const attackers =
      attackingTeam.players.filter(
        player =>
          resolveTacticalRole(
            player,
            attackingTeam
              .roleOverrides
          ) ===
          rule.attackerRole
      );

    const defenders =
      defendingTeam.players.filter(
        player =>
          resolveTacticalRole(
            player,
            defendingTeam
              .roleOverrides
          ) ===
          rule.defenderRole
      );

    for (
      const attacker
      of attackers
    ) {
      for (
        const defender
        of defenders
      ) {
        output.push(
          buildMatchup({
            direction,

            rule,

            attacker,

            defender,

            attackerRoleOverrides:
              attackingTeam
                .roleOverrides,

            defenderRoleOverrides:
              defendingTeam
                .roleOverrides,
          })
        );
      }
    }
  }

  return output;
}

// =========================================================
// DEDUPLICAR
// =========================================================

function deduplicateMatchups(
  matchups:
    TacticalMatchup[]
) {
  const map =
    new Map<
      string,
      TacticalMatchup
    >();

  for (
    const matchup
    of matchups
  ) {
    if (
      !map.has(
        matchup.id
      )
    ) {
      map.set(
        matchup.id,
        matchup
      );
    }
  }

  return [
    ...map.values(),
  ];
}

// =========================================================
// API PÚBLICA
// =========================================================

export function buildTacticalMatchupEngine(
  teamA:
    MatchupTeamInput,
  teamB:
    MatchupTeamInput
):
  TacticalMatchupEngineResult {
  const teamAAttacking =
    buildDirectionalMatchups({
      attackingTeam:
        teamA,

      defendingTeam:
        teamB,

      direction:
        "team_a_attacking",
    });

  const teamBAttacking =
    buildDirectionalMatchups({
      attackingTeam:
        teamB,

      defendingTeam:
        teamA,

      direction:
        "team_b_attacking",
    });

  const matchups =
    deduplicateMatchups([
      ...teamAAttacking,
      ...teamBAttacking,
    ]);

  return {
    version:
      MATCHUP_ENGINE_VERSION,

    teams: {
      teamA: {
        id:
          teamA.id,

        name:
          teamA.name,

        players:
          teamA.players
            .length,
      },

      teamB: {
        id:
          teamB.id,

        name:
          teamB.name,

        players:
          teamB.players
            .length,
      },
    },

    matchups,

    methodology: {
      basis:
        "positional_matchup",

      spatialData:
        false,

      winnerSelection:
        false,

      scoring:
        "none",

      description:
        "El motor cruza jugadores de ambos equipos utilizando roles tácticos compatibles y señales estadísticas previamente calculadas. Cuando existen roles enriquecidos desde formación/grid, esos roles tienen prioridad sobre la posición general entregada por el proveedor. Además genera una lectura textual determinística basada únicamente en las evidencias disponibles, sin seleccionar ganadores ni asignar puntuaciones.",

      limitations: [
        "No existe información x/y de acciones ni tracking de jugadores.",
        "Los roles enriquecidos se infieren a partir de las formaciones y posiciones registradas en titularidades recientes.",
        "Una posición táctica inferida no garantiza que dos jugadores hayan ocupado exactamente la misma zona durante todos los minutos del partido.",
        "Los enfrentamientos son hipótesis posicionales construidas a partir de roles, no enfrentamientos espaciales observados.",
        "El motor conserva cobertura, calidad de muestra y fiabilidad para evitar tratar todas las observaciones como equivalentes.",
        "Las narrativas describen evidencia estadística y contexto posicional; no predicen quién ganará el enfrentamiento.",
        "No se generan notas, rankings ni ganadores de los enfrentamientos.",
      ],
    },
  };
}