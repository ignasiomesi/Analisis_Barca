import type {
  getStatisticalAnalysis,
} from "@/lib/statistical-engine";

import type {
  getLiveTacticalAnalysis,
} from "@/lib/tactics/live-matchup-analysis";

import type {
  PlayerAnalysis,
  PlayerMetric,
} from "@/lib/players/player-engine";

import {
  simulateMatch,
} from "./match-simulator";

// =========================================================
// TIPOS BASE
// =========================================================

type Analysis = Awaited<
  ReturnType<
    typeof getStatisticalAnalysis
  >
>;

type TacticalAnalysis =
  Awaited<
    ReturnType<
      typeof getLiveTacticalAnalysis
    >
  >;

type TacticalTeam =
  TacticalAnalysis["teamA"];

type PlayerMetricKey =
  keyof PlayerAnalysis[
    "windows"
  ]["last20"]["metrics"];

type TeamSide =
  | "home"
  | "away";

type SimulationEventType =
  | "goal"
  | "yellow_card";

type PlayerCandidate = {
  id: string;

  name: string;

  position:
    string | null;

  role: string;

  player:
    PlayerAnalysis;
};

type WeightedCandidate = {
  player:
    PlayerCandidate;

  weight:
    number;
};

export type SimulationPlayerEvent = {
  id: string;

  type:
    SimulationEventType;

  minute:
    number;

  side:
    TeamSide;

  teamId:
    string;

  teamName:
    string;

  player: {
    id:
      string;

    name:
      string;

    role:
      string;

    position:
      string | null;
  };

  assist:
    | {
        id:
          string;

        name:
          string;

        role:
          string;

        position:
          string | null;
      }
    | null;

  scoreAfter:
    | {
        home:
          number;

        away:
          number;
      }
    | null;

  basis:
    string[];
};

type TeamEventModel = {
  id:
    string;

  name:
    string;

  candidates:
    PlayerCandidate[];

  scorerWeights:
    WeightedCandidate[];

  assistWeights:
    WeightedCandidate[];

  yellowWeights:
    WeightedCandidate[];

  assistProbability:
    number;
};

// =========================================================
// CONFIG
// =========================================================

const MODEL_VERSION =
  "simulation-v1.2";

const EVENT_SEED_VERSION =
  "player-events-v1";

const DEFAULT_ASSIST_PROBABILITY =
  0.7;

// =========================================================
// HELPERS
// =========================================================

function clamp(
  value:
    number,
  min:
    number,
  max:
    number
) {
  return Math.min(
    max,
    Math.max(
      min,
      value
    )
  );
}

function normalizeText(
  value:
    string |
    null |
    undefined
) {
  return String(
    value ?? ""
  )
    .normalize(
      "NFD"
    )
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .trim()
    .toLowerCase();
}

// =========================================================
// RANDOM DETERMINÍSTICO
// =========================================================

function hashSeed(
  value:
    string
) {
  let hash =
    2166136261;

  for (
    let i = 0;
    i < value.length;
    i++
  ) {
    hash ^=
      value.charCodeAt(
        i
      );

    hash =
      Math.imul(
        hash,
        16777619
      );
  }

  return (
    hash >>>
    0
  );
}

function mulberry32(
  seed:
    number
) {
  let state =
    seed >>> 0;

  return () => {
    state +=
      0x6d2b79f5;

    let t =
      state;

    t =
      Math.imul(
        t ^
          (
            t >>>
            15
          ),
        t |
          1
      );

    t ^=
      t +
      Math.imul(
        t ^
          (
            t >>>
            7
          ),
        t |
          61
      );

    return (
      (
        t ^
          (
            t >>>
            14
          )
      ) >>>
      0
    ) /
      4294967296;
  };
}

// =========================================================
// CALIDAD DE MÉTRICA
// =========================================================

function sampleFactor(
  quality:
    string
) {
  switch (
    quality
  ) {
    case "strong":
      return 1;

    case "moderate":
      return 0.85;

    case "low":
      return 0.65;

    case "very_low":
      return 0.4;

    default:
      return 0;
  }
}

function reliabilityFactor(
  reliability:
    string
) {
  switch (
    reliability
  ) {
    case "sufficient_coverage":
      return 1;

    case "low_coverage":
      return 0.65;

    default:
      return 0;
  }
}

function metricValue(
  metric:
    PlayerMetric
) {
  if (
    metric.value ===
    null
  ) {
    return 0;
  }

  return (
    metric.value *
    sampleFactor(
      metric.sampleQuality
    ) *
    reliabilityFactor(
      metric.reliability
    )
  );
}

// =========================================================
// MÉTRICAS 5 / 10 / 20
// =========================================================

function blendedPlayerMetric(
  player:
    PlayerAnalysis,
  key:
    PlayerMetricKey
) {
  const last5 =
    metricValue(
      player
        .windows
        .last5
        .metrics[
          key
        ]
    );

  const last10 =
    metricValue(
      player
        .windows
        .last10
        .metrics[
          key
        ]
    );

  const last20 =
    metricValue(
      player
        .windows
        .last20
        .metrics[
          key
        ]
    );

  /*
   * En eventos individuales damos
   * prioridad a la actividad reciente.
   */
  return (
    last5 *
      0.5 +
    last10 *
      0.3 +
    last20 *
      0.2
  );
}

function activityFactor(
  player:
    PlayerAnalysis
) {
  const minutes5 =
    player
      .windows
      .last5
      .minutes;

  const minutes10 =
    player
      .windows
      .last10
      .minutes;

  const recent =
    clamp(
      minutes5 /
        450,
      0,
      1
    );

  const medium =
    clamp(
      minutes10 /
        900,
      0,
      1
    );

  return (
    recent *
      0.7 +
    medium *
      0.3
  );
}

// =========================================================
// ROL
// =========================================================

function fallbackRole(
  position:
    string | null
) {
  const value =
    normalizeText(
      position
    );

  if (
    value.includes(
      "goalkeeper"
    )
  ) {
    return "goalkeeper";
  }

  if (
    value.includes(
      "defender"
    )
  ) {
    return "centre_back";
  }

  if (
    value.includes(
      "midfielder"
    )
  ) {
    return "central_midfield";
  }

  if (
    value.includes(
      "attacker"
    )
  ) {
    return "attacker";
  }

  return "unknown";
}

function scoringRoleFactor(
  role:
    string
) {
  switch (
    role
  ) {
    case "attacker":
      return 1;

    case "right_wide":
    case "left_wide":
      return 0.9;

    case "attacking_midfield":
      return 0.75;

    case "central_midfield":
      return 0.45;

    case "defensive_midfield":
      return 0.25;

    case "right_back":
    case "left_back":
      return 0.2;

    case "centre_back":
      return 0.15;

    case "goalkeeper":
      return 0.01;

    default:
      return 0.15;
  }
}

function assistRoleFactor(
  role:
    string
) {
  switch (
    role
  ) {
    case "attacking_midfield":
      return 1;

    case "right_wide":
    case "left_wide":
      return 0.9;

    case "central_midfield":
      return 0.85;

    case "attacker":
      return 0.65;

    case "right_back":
    case "left_back":
      return 0.55;

    case "defensive_midfield":
      return 0.5;

    case "centre_back":
      return 0.15;

    case "goalkeeper":
      return 0.05;

    default:
      return 0.3;
  }
}

function yellowRoleFactor(
  role:
    string
) {
  switch (
    role
  ) {
    case "centre_back":
      return 1;

    case "defensive_midfield":
      return 0.95;

    case "right_back":
    case "left_back":
      return 0.85;

    case "central_midfield":
      return 0.75;

    case "attacking_midfield":
      return 0.5;

    case "attacker":
    case "right_wide":
    case "left_wide":
      return 0.4;

    case "goalkeeper":
      return 0.2;

    default:
      return 0.5;
  }
}

// =========================================================
// NORMALIZAR VALORES ENTRE JUGADORES
// =========================================================

function normalizedValues(
  players:
    PlayerCandidate[],
  getValue:
    (
      player:
        PlayerCandidate
    ) =>
      number
) {
  const raw =
    players.map(
      player =>
        Math.max(
          0,
          getValue(
            player
          )
        )
    );

  const maximum =
    raw.length >
      0
      ? Math.max(
          ...raw
        )
      : 0;

  return raw.map(
    value =>
      maximum >
        0
        ? value /
          maximum
        : 0
  );
}

// =========================================================
// CANDIDATOS
// =========================================================

function buildCandidates(
  team:
    TacticalTeam
) {
  return team
    .players
    .map(
      player => {
        const id =
          String(
            player
              .player
              .id
          );

        const role =
          team
            .selectedRoles[
              id
            ] ??
          fallbackRole(
            player
              .player
              .position
          );

        return {
          id,

          name:
            player
              .player
              .name,

          position:
            player
              .player
              .position,

          role,

          player,
        };
      }
    )
    .filter(
      candidate =>
        candidate
          .player
          .windows
          .last20
          .minutes >
        0
    );
}

// =========================================================
// PESOS DE GOLEADOR
// =========================================================

function buildScorerWeights(
  candidates:
    PlayerCandidate[]
) {
  const fieldPlayers =
    candidates.filter(
      candidate =>
        candidate.role !==
        "goalkeeper"
    );

  const pool =
    fieldPlayers.length >
      0
      ? fieldPlayers
      : candidates;

  const goals =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "goalsPer90"
        )
    );

  const shotsOnTarget =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "shotsOnTargetPer90"
        )
    );

  const shots =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "shotsPer90"
        )
    );

  const activity =
    normalizedValues(
      pool,
      candidate =>
        activityFactor(
          candidate.player
        )
    );

  return pool.map(
    (
      candidate,
      index
    ) => ({
      player:
        candidate,

      weight:
        0.02 +
        goals[index] *
          0.35 +
        shotsOnTarget[index] *
          0.25 +
        shots[index] *
          0.15 +
        activity[index] *
          0.13 +
        scoringRoleFactor(
          candidate.role
        ) *
          0.1,
    })
  );
}

// =========================================================
// PESOS DE ASISTENCIA
// =========================================================

function buildAssistWeights(
  candidates:
    PlayerCandidate[]
) {
  const fieldPlayers =
    candidates.filter(
      candidate =>
        candidate.role !==
        "goalkeeper"
    );

  const pool =
    fieldPlayers.length >
      0
      ? fieldPlayers
      : candidates;

  const assists =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "assistsPer90"
        )
    );

  const keyPasses =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "keyPassesPer90"
        )
    );

  const chances =
    normalizedValues(
      pool,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "chancesCreatedPer90"
        )
    );

  const activity =
    normalizedValues(
      pool,
      candidate =>
        activityFactor(
          candidate.player
        )
    );

  return pool.map(
    (
      candidate,
      index
    ) => ({
      player:
        candidate,

      weight:
        0.02 +
        assists[index] *
          0.3 +
        keyPasses[index] *
          0.25 +
        chances[index] *
          0.2 +
        activity[index] *
          0.15 +
        assistRoleFactor(
          candidate.role
        ) *
          0.1,
    })
  );
}

// =========================================================
// PESOS DE AMARILLA
// =========================================================

function buildYellowWeights(
  candidates:
    PlayerCandidate[]
) {
  const yellows =
    normalizedValues(
      candidates,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "yellowCardsPer90"
        )
    );

  const fouls =
    normalizedValues(
      candidates,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "foulsPer90"
        )
    );

  const duels =
    normalizedValues(
      candidates,
      candidate =>
        blendedPlayerMetric(
          candidate.player,
          "duelsPer90"
        )
    );

  const activity =
    normalizedValues(
      candidates,
      candidate =>
        activityFactor(
          candidate.player
        )
    );

  return candidates.map(
    (
      candidate,
      index
    ) => ({
      player:
        candidate,

      weight:
        0.02 +
        yellows[index] *
          0.4 +
        fouls[index] *
          0.25 +
        duels[index] *
          0.15 +
        activity[index] *
          0.1 +
        yellowRoleFactor(
          candidate.role
        ) *
          0.1,
    })
  );
}

// =========================================================
// PROBABILIDAD DE ASISTENCIA
// =========================================================

function teamAssistProbability(
  candidates:
    PlayerCandidate[]
) {
  let goalProduction =
    0;

  let assistProduction =
    0;

  let totalMinutes =
    0;

  for (
    const candidate
    of candidates
  ) {
    const minutes =
      candidate
        .player
        .windows
        .last20
        .minutes;

    if (
      minutes <=
      0
    ) {
      continue;
    }

    totalMinutes +=
      minutes;

    goalProduction +=
      blendedPlayerMetric(
        candidate.player,
        "goalsPer90"
      ) *
      minutes;

    assistProduction +=
      blendedPlayerMetric(
        candidate.player,
        "assistsPer90"
      ) *
      minutes;
  }

  if (
    totalMinutes <=
      0 ||
    goalProduction <=
      0
  ) {
    return (
      DEFAULT_ASSIST_PROBABILITY
    );
  }

  const ratio =
    assistProduction /
    goalProduction;

  return clamp(
    ratio,
    0.4,
    0.9
  );
}

// =========================================================
// MODELO DE EQUIPO
// =========================================================

function buildTeamEventModel(
  team:
    TacticalTeam
):
  TeamEventModel {
  const candidates =
    buildCandidates(
      team
    );

  if (
    candidates.length ===
    0
  ) {
    throw new Error(
      `No hay jugadores elegibles para ${team.name}.`
    );
  }

  return {
    id:
      String(
        team.id
      ),

    name:
      team.name,

    candidates,

    scorerWeights:
      buildScorerWeights(
        candidates
      ),

    assistWeights:
      buildAssistWeights(
        candidates
      ),

    yellowWeights:
      buildYellowWeights(
        candidates
      ),

    assistProbability:
      teamAssistProbability(
        candidates
      ),
  };
}

// =========================================================
// SELECCIÓN PONDERADA
// =========================================================

function weightedChoice(
  items:
    WeightedCandidate[],
  random:
    () =>
      number,
  excludedIds:
    Set<string> =
      new Set()
) {
  const eligible =
    items.filter(
      item =>
        !excludedIds.has(
          item
            .player
            .id
        )
    );

  if (
    eligible.length ===
    0
  ) {
    return null;
  }

  const total =
    eligible.reduce(
      (
        sum,
        item
      ) =>
        sum +
        Math.max(
          0,
          item.weight
        ),
      0
    );

  if (
    total <=
    0
  ) {
    const index =
      Math.min(
        eligible.length -
          1,
        Math.floor(
          random() *
            eligible.length
        )
      );

    return (
      eligible[
        index
      ]?.player ??
      null
    );
  }

  let cursor =
    random() *
    total;

  for (
    const item
    of eligible
  ) {
    cursor -=
      Math.max(
        0,
        item.weight
      );

    if (
      cursor <=
      0
    ) {
      return (
        item.player
      );
    }
  }

  return (
    eligible[
      eligible.length -
        1
    ]?.player ??
    null
  );
}

// =========================================================
// MINUTO
// =========================================================

function eventMinute(
  random:
    () =>
      number
) {
  /*
   * V1.2 todavía no tiene
   * distribución histórica de minutos.
   *
   * Por transparencia usamos una
   * distribución uniforme 1-90.
   */
  return (
    1 +
    Math.floor(
      random() *
        90
    )
  );
}

// =========================================================
// EVENTO DE GOL
// =========================================================

function buildGoalEvent({
  side,
  team,
  random,
}: {
  side:
    TeamSide;

  team:
    TeamEventModel;

  random:
    () =>
      number;
}):
  SimulationPlayerEvent | null {
  const scorer =
    weightedChoice(
      team.scorerWeights,
      random
    );

  if (!scorer) {
    return null;
  }

  let assist:
    PlayerCandidate | null =
    null;

  if (
    random() <
    team.assistProbability
  ) {
    assist =
      weightedChoice(
        team.assistWeights,
        random,
        new Set([
          scorer.id,
        ])
      );
  }

  return {
    id:
      "",

    type:
      "goal",

    minute:
      eventMinute(
        random
      ),

    side,

    teamId:
      team.id,

    teamName:
      team.name,

    player: {
      id:
        scorer.id,

      name:
        scorer.name,

      role:
        scorer.role,

      position:
        scorer.position,
    },

    assist:
      assist
        ? {
            id:
              assist.id,

            name:
              assist.name,

            role:
              assist.role,

            position:
              assist.position,
          }
        : null,

    scoreAfter:
      null,

    basis: [
      "goles por 90",
      "tiros al arco por 90",
      "tiros por 90",
      "actividad reciente",
      "rol táctico",
    ],
  };
}

// =========================================================
// EVENTOS DE AMARILLA
// =========================================================

function buildYellowEvents({
  side,
  team,
  count,
  random,
}: {
  side:
    TeamSide;

  team:
    TeamEventModel;

  count:
    number;

  random:
    () =>
      number;
}) {
  const events:
    SimulationPlayerEvent[] =
    [];

  /*
   * Intentamos no asignar dos amarillas
   * al mismo jugador en la misma
   * simulación.
   */
  const usedPlayers =
    new Set<string>();

  for (
    let i = 0;
    i < count;
    i++
  ) {
    let player =
      weightedChoice(
        team.yellowWeights,
        random,
        usedPlayers
      );

    /*
     * Caso extremo:
     * si el número de tarjetas supera
     * la cantidad de candidatos, se
     * permite reutilizar el pool.
     */
    if (!player) {
      player =
        weightedChoice(
          team.yellowWeights,
          random
        );
    }

    if (!player) {
      continue;
    }

    usedPlayers.add(
      player.id
    );

    events.push({
      id:
        "",

      type:
        "yellow_card",

      minute:
        eventMinute(
          random
        ),

      side,

      teamId:
        team.id,

      teamName:
        team.name,

      player: {
        id:
          player.id,

        name:
          player.name,

        role:
          player.role,

        position:
          player.position,
      },

      assist:
        null,

      scoreAfter:
        null,

      basis: [
        "amarillas por 90",
        "faltas por 90",
        "duelos por 90",
        "actividad reciente",
        "rol táctico",
      ],
    });
  }

  return events;
}

// =========================================================
// TIMELINE
// =========================================================

function buildTimeline({
  simulationNumber,
  homeGoals,
  awayGoals,
  homeYellowCards,
  awayYellowCards,
  homeTeam,
  awayTeam,
  seedBase,
}: {
  simulationNumber:
    number;

  homeGoals:
    number;

  awayGoals:
    number;

  homeYellowCards:
    number | null;

  awayYellowCards:
    number | null;

  homeTeam:
    TeamEventModel;

  awayTeam:
    TeamEventModel;

  seedBase:
    string;
}) {
  const random =
    mulberry32(
      hashSeed(
        [
          EVENT_SEED_VERSION,
          seedBase,
          simulationNumber,
        ].join(
          "|"
        )
      )
    );

  const events:
    SimulationPlayerEvent[] =
    [];

  // =======================================================
  // GOLES LOCAL
  // =======================================================

  for (
    let i = 0;
    i < homeGoals;
    i++
  ) {
    const event =
      buildGoalEvent({
        side:
          "home",

        team:
          homeTeam,

        random,
      });

    if (event) {
      events.push(
        event
      );
    }
  }

  // =======================================================
  // GOLES VISITA
  // =======================================================

  for (
    let i = 0;
    i < awayGoals;
    i++
  ) {
    const event =
      buildGoalEvent({
        side:
          "away",

        team:
          awayTeam,

        random,
      });

    if (event) {
      events.push(
        event
      );
    }
  }

  // =======================================================
  // AMARILLAS LOCAL
  // =======================================================

  events.push(
    ...buildYellowEvents({
      side:
        "home",

      team:
        homeTeam,

      count:
        homeYellowCards ??
        0,

      random,
    })
  );

  // =======================================================
  // AMARILLAS VISITA
  // =======================================================

  events.push(
    ...buildYellowEvents({
      side:
        "away",

      team:
        awayTeam,

      count:
        awayYellowCards ??
        0,

      random,
    })
  );

  // =======================================================
  // ORDEN CRONOLÓGICO
  // =======================================================

  events.sort(
    (
      a,
      b
    ) => {
      if (
        a.minute !==
        b.minute
      ) {
        return (
          a.minute -
          b.minute
        );
      }

      /*
       * Si dos eventos caen en el
       * mismo minuto mostramos primero
       * la tarjeta y luego el gol.
       */
      if (
        a.type ===
          b.type
      ) {
        return 0;
      }

      return (
        a.type ===
        "yellow_card"
          ? -1
          : 1
      );
    }
  );

  // =======================================================
  // MARCADOR DESPUÉS DE CADA GOL
  // =======================================================

  let currentHomeGoals =
    0;

  let currentAwayGoals =
    0;

  return events.map(
    (
      event,
      index
    ) => {
      if (
        event.type ===
        "goal"
      ) {
        if (
          event.side ===
          "home"
        ) {
          currentHomeGoals +=
            1;
        } else {
          currentAwayGoals +=
            1;
        }
      }

      return {
        ...event,

        id:
          `${simulationNumber}-${index + 1}`,

        scoreAfter:
          event.type ===
          "goal"
            ? {
                home:
                  currentHomeGoals,

                away:
                  currentAwayGoals,
              }
            : null,
      };
    }
  );
}

// =========================================================
// ENCONTRAR EQUIPO TÁCTICO
// =========================================================

function tacticalTeamById(
  analysis:
    TacticalAnalysis | null,
  id:
    string | number
): TacticalTeam | null {
  if (!analysis) {
    return null;
  }

  const targetId =
    String(
      id
    );

  if (
    String(
      analysis
        .teamA
        .id
    ) ===
    targetId
  ) {
    return (
      analysis.teamA
    );
  }

  if (
    String(
      analysis
        .teamB
        .id
    ) ===
    targetId
  ) {
    return (
      analysis.teamB
    );
  }

  throw new Error(
    `No existe contexto de jugadores para el equipo ${targetId}.`
  );
}

// =========================================================
// SIMULADOR V1.2
// =========================================================

export function simulateMatchV12(
  analysis:
    Analysis,
  tacticalAnalysis:
    TacticalAnalysis | null,
  requestedIterations =
    10_000
) {
  /*
   * Fundamental:
   *
   * V1.2 NO vuelve a calcular
   * el marcador.
   *
   * Reutiliza exactamente V1.1
   * y solamente añade eventos
   * individuales a sus ejemplos.
   */
  const base =
    simulateMatch(
      analysis,
      requestedIterations
    );

  const homeTactical =
    tacticalTeamById(
      tacticalAnalysis,
      analysis
        .nextMatch
        .home
        .id
    );

  const awayTactical =
    tacticalTeamById(
      tacticalAnalysis,
      analysis
        .nextMatch
        .away
        .id
    );

  if (
    !homeTactical ||
    !awayTactical
  ) {
    return {
      ...base,

      version:
        MODEL_VERSION,

      baseVersion:
        base.version,

      eventModel: {
        home: {
          id: String(
            analysis
              .nextMatch
              .home
              .id
          ),

          name:
            analysis
              .nextMatch
              .home
              .nombre,

          players: 0,

          assistProbability: 0,
        },

        away: {
          id: String(
            analysis
              .nextMatch
              .away
              .id
          ),

          name:
            analysis
              .nextMatch
              .away
              .nombre,

          players: 0,

          assistProbability: 0,
        },
      },

      examples:
        base.examples.map(
          example => ({
            ...example,

            events:
              [] as SimulationPlayerEvent[],
          })
        ),

      methodology: {
        ...base.methodology,

        version:
          MODEL_VERSION,

        playerEvents: {
          enabled:
            false,

          source:
            "player-engine-v1 + tactical roles",

          scorerAssignment: [
            "goles por 90",
            "tiros al arco por 90",
            "tiros por 90",
            "actividad reciente",
            "rol táctico",
          ],

          assistAssignment: [
            "asistencias por 90",
            "pases clave por 90",
            "ocasiones creadas por 90",
            "actividad reciente",
            "rol táctico",
          ],

          yellowCardAssignment: [
            "amarillas por 90",
            "faltas por 90",
            "duelos por 90",
            "actividad reciente",
            "rol táctico",
          ],

          eventMinutes:
            "uniform_1_to_90",

          eventMinuteCalibration:
            false,

          scorePreservedFromV11:
            true,

          note:
            "Eventos individuales no disponibles temporalmente por falta de registros de jugadores en uno de los equipos; el marcador y las métricas colectivas se conservan intactos.",
        },
      },
    };
  }

  const homeTeam =
    buildTeamEventModel(
      homeTactical
    );

  const awayTeam =
    buildTeamEventModel(
      awayTactical
    );

  const seedBase =
    [
      analysis
        .nextMatch
        .id,

      analysis
        .nextMatch
        .date,

      base
        .seeds
        .goals,

      homeTeam.id,

      awayTeam.id,
    ].join(
      "|"
    );

  const examples =
    base.examples.map(
      example => ({
        ...example,

        events:
          buildTimeline({
            simulationNumber:
              example.simulation,

            homeGoals:
              example.homeGoals,

            awayGoals:
              example.awayGoals,

            homeYellowCards:
              example.homeYellowCards,

            awayYellowCards:
              example.awayYellowCards,

            homeTeam,

            awayTeam,

            seedBase,
          }),
      })
    );

  return {
    ...base,

    version:
      MODEL_VERSION,

    baseVersion:
      base.version,

    eventModel: {
      home: {
        id:
          homeTeam.id,

        name:
          homeTeam.name,

        players:
          homeTeam
            .candidates
            .length,

        assistProbability:
          Math.round(
            homeTeam
              .assistProbability *
              100
          ) /
          100,
      },

      away: {
        id:
          awayTeam.id,

        name:
          awayTeam.name,

        players:
          awayTeam
            .candidates
            .length,

        assistProbability:
          Math.round(
            awayTeam
              .assistProbability *
              100
          ) /
          100,
      },
    },

    examples,

    methodology: {
      ...base.methodology,

      version:
        MODEL_VERSION,

      playerEvents: {
        enabled:
          true,

        source:
          "player-engine-v1 + tactical roles",

        scorerAssignment: [
          "goles por 90",
          "tiros al arco por 90",
          "tiros por 90",
          "actividad reciente",
          "rol táctico",
        ],

        assistAssignment: [
          "asistencias por 90",
          "pases clave por 90",
          "ocasiones creadas por 90",
          "actividad reciente",
          "rol táctico",
        ],

        yellowCardAssignment: [
          "amarillas por 90",
          "faltas por 90",
          "duelos por 90",
          "actividad reciente",
          "rol táctico",
        ],

        eventMinutes:
          "uniform_1_to_90",

        eventMinuteCalibration:
          false,

        scorePreservedFromV11:
          true,

        note:
          "Los eventos individuales son una simulación plausible y determinística. Los minutos todavía no están calibrados con distribuciones históricas por minuto.",
      },
    },
  };
}

export type MatchSimulationV12 =
  ReturnType<
    typeof simulateMatchV12
  >;