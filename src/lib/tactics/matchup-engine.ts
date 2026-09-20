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

  /*
   * Roles tácticos enriquecidos.
   *
   * Ejemplo:
   *
   * {
   *   "386828": "right_wide",
   *   "396623": "centre_back"
   * }
   *
   * Si existe override, tiene prioridad
   * sobre la posición general del proveedor.
   */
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

  /*
   * Posición original del proveedor.
   *
   * Ejemplo:
   * Defender / Midfielder / Attacker
   */
  position: string | null;

  /*
   * Rol táctico utilizado realmente
   * por el Matchup Engine.
   */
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

  /*
   * Cuando tenemos un rol enriquecido
   * desde formación/grid, tiene prioridad.
   *
   * Ejemplo:
   *
   * API-Football:
   * Lamine → Attacker
   *
   * Formación reciente:
   * Lamine → right_wide
   *
   * Resultado:
   * right_wide
   */
  if (
    override &&
    override !==
      "unknown"
  ) {
    return override;
  }

  /*
   * Fallback para fuentes que ya
   * entreguen posiciones suficientemente
   * detalladas.
   */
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

  /*
   * Para entrar al matchup necesitamos,
   * al menos, valor histórico last20.
   */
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
    evidence.length === 0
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
    values.length === 0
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
    evidence.length === 0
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

  /*
   * Para llamar "sufficient" a la
   * evidencia pedimos:
   *
   * - todas las señales solicitadas
   * - cobertura suficiente
   * - muestra moderate o strong
   *
   * No significa que un jugador
   * sea mejor que otro.
   */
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

    dataQuality: {
      status:
        matchupQualityStatus(
          attackerQuality,
          defenderQuality
        ),

      attacker:
        attackerQuality,

      defender:
        defenderQuality,
    },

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
    /*
     * IMPORTANTE:
     *
     * Aquí ya no clasificamos únicamente
     * player.player.position.
     *
     * Primero intentamos utilizar el rol
     * táctico enriquecido recibido desde
     * Squad Selector.
     */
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
        "El motor cruza jugadores de ambos equipos utilizando roles tácticos compatibles y señales estadísticas previamente calculadas. Cuando existen roles enriquecidos desde formación/grid, esos roles tienen prioridad sobre la posición general entregada por el proveedor. El resultado es evidencia estructurada para análisis táctico, no una predicción de quién ganará cada duelo.",

      limitations: [
        "No existe información x/y de acciones ni tracking de jugadores.",
        "Los roles enriquecidos se infieren a partir de las formaciones y posiciones registradas en titularidades recientes.",
        "Una posición táctica inferida no garantiza que dos jugadores hayan ocupado exactamente la misma zona durante todos los minutos del partido.",
        "Los enfrentamientos son hipótesis posicionales construidas a partir de roles, no enfrentamientos espaciales observados.",
        "El motor conserva cobertura, calidad de muestra y fiabilidad para evitar tratar todas las observaciones como equivalentes.",
        "No se generan notas, rankings ni ganadores de los enfrentamientos.",
      ],
    },
  };
}