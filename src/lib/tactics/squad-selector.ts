import type {
  PlayerAnalysis,
  SampleQuality,
} from "../players/player-engine";

import type {
  PlayerSignalsResult,
} from "../players/player-signals";

import {
  classifyTacticalRole,
} from "./matchup-engine.ts";

import type {
  TacticalRole,
} from "./matchup-engine.ts";

export const SQUAD_SELECTOR_VERSION =
  "squad-selector-v1";

// =========================================================
// CONFIGURACIÓN
// =========================================================

export type SquadRoleLimits =
  Partial<
    Record<
      TacticalRole,
      number
    >
  >;

export type SquadSelectorConfig = {
  minMinutes20?: number;

  requireRecentPresence?: boolean;

  roleLimits?: SquadRoleLimits;

  /*
   * Permite reemplazar la posición general
   * del proveedor por el rol táctico
   * enriquecido obtenido desde formación/grid.
   *
   * Ejemplo:
   *
   * {
   *   "386828": "right_wide",
   *   "396623": "centre_back"
   * }
   */
  roleOverrides?: Record<
    string,
    TacticalRole
  >;
};

const DEFAULT_ROLE_LIMITS:
  Record<
    TacticalRole,
    number
  > = {
    goalkeeper: 1,

    right_back: 2,

    left_back: 2,

    centre_back: 3,

    defensive_midfield: 2,

    central_midfield: 3,

    attacking_midfield: 2,

    right_wide: 2,

    left_wide: 2,

    attacker: 2,

    unknown: 0,
  };

const DEFAULT_MIN_MINUTES_20 =
  180;

// =========================================================
// OUTPUT
// =========================================================

export type SquadCandidate = {
  player: {
    id: string;

    name: string;

    position: string | null;

    role: TacticalRole;
  };

  activity: {
    last5: {
      minutes: number;

      appearances: number;

      squadEntries: number;
    };

    last10: {
      minutes: number;

      appearances: number;

      squadEntries: number;
    };

    last20: {
      minutes: number;

      appearances: number;

      squadEntries: number;

      sampleQuality:
        SampleQuality;
    };
  };

  signals:
    PlayerSignalsResult;
};

export type SquadRoleSelection = {
  role:
    TacticalRole;

  limit:
    number;

  candidates:
    number;

  selected:
    SquadCandidate[];
};

export type SquadSelectorResult = {
  version: string;

  totalPlayersInput:
    number;

  totalEligible:
    number;

  totalSelected:
    number;

  selectedPlayers:
    PlayerAnalysis[];

  selectedSignals:
    PlayerSignalsResult[];

  /*
   * Rol táctico final utilizado
   * para cada jugador seleccionado.
   *
   * Esto permite pasar exactamente
   * el mismo rol al Matchup Engine.
   */
  selectedRoles:
    Record<
      string,
      TacticalRole
    >;

  roles:
    SquadRoleSelection[];

  methodology: {
    startingXiPrediction:
      false;

    performanceScoring:
      "none";

    rankingBasis:
      string[];

    eligibility:
      string[];

    description:
      string;
  };
};

// =========================================================
// SAMPLE QUALITY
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
// RESOLVER ROL TÁCTICO
// =========================================================

function resolveCandidateRole(
  player:
    PlayerAnalysis,
  roleOverrides:
    Record<
      string,
      TacticalRole
    >
):
  TacticalRole {
  const enrichedRole =
    roleOverrides[
      player.player.id
    ];

  /*
   * Si tenemos un rol enriquecido
   * válido, tiene prioridad.
   */
  if (
    enrichedRole &&
    enrichedRole !==
      "unknown"
  ) {
    return enrichedRole;
  }

  /*
   * Si no existe override,
   * mantenemos el comportamiento
   * anterior como fallback.
   */
  return classifyTacticalRole(
    player.player.position
  );
}

// =========================================================
// CANDIDATOS
// =========================================================

function toCandidate(
  player:
    PlayerAnalysis,
  signals:
    PlayerSignalsResult,
  roleOverrides:
    Record<
      string,
      TacticalRole
    >
):
  SquadCandidate {
  const role =
    resolveCandidateRole(
      player,
      roleOverrides
    );

  return {
    player: {
      id:
        player.player.id,

      name:
        player.player.name,

      position:
        player.player.position,

      role,
    },

    activity: {
      last5: {
        minutes:
          player.windows
            .last5
            .minutes,

        appearances:
          player.windows
            .last5
            .appearances,

        squadEntries:
          player.windows
            .last5
            .squadEntries,
      },

      last10: {
        minutes:
          player.windows
            .last10
            .minutes,

        appearances:
          player.windows
            .last10
            .appearances,

        squadEntries:
          player.windows
            .last10
            .squadEntries,
      },

      last20: {
        minutes:
          player.windows
            .last20
            .minutes,

        appearances:
          player.windows
            .last20
            .appearances,

        squadEntries:
          player.windows
            .last20
            .squadEntries,

        sampleQuality:
          player.windows
            .last20
            .sampleQuality,
      },
    },

    signals,
  };
}

// =========================================================
// ORDEN DE RELEVANCIA RECIENTE
// =========================================================

function compareCandidates(
  a:
    SquadCandidate,
  b:
    SquadCandidate
) {
  /*
   * No es una nota de rendimiento.
   *
   * Priorizamos actividad reciente:
   *
   * 1. minutos últimos 5
   * 2. apariciones últimos 5
   * 3. minutos últimos 10
   * 4. apariciones últimos 10
   * 5. minutos últimos 20
   * 6. calidad de muestra
   *
   * Finalmente usamos nombre para
   * asegurar orden determinista.
   */

  if (
    a.activity
      .last5
      .minutes !==
    b.activity
      .last5
      .minutes
  ) {
    return (
      b.activity
        .last5
        .minutes -
      a.activity
        .last5
        .minutes
    );
  }

  if (
    a.activity
      .last5
      .appearances !==
    b.activity
      .last5
      .appearances
  ) {
    return (
      b.activity
        .last5
        .appearances -
      a.activity
        .last5
        .appearances
    );
  }

  if (
    a.activity
      .last10
      .minutes !==
    b.activity
      .last10
      .minutes
  ) {
    return (
      b.activity
        .last10
        .minutes -
      a.activity
        .last10
        .minutes
    );
  }

  if (
    a.activity
      .last10
      .appearances !==
    b.activity
      .last10
      .appearances
  ) {
    return (
      b.activity
        .last10
        .appearances -
      a.activity
        .last10
        .appearances
    );
  }

  if (
    a.activity
      .last20
      .minutes !==
    b.activity
      .last20
      .minutes
  ) {
    return (
      b.activity
        .last20
        .minutes -
      a.activity
        .last20
        .minutes
    );
  }

  const qualityDifference =
    SAMPLE_QUALITY_ORDER[
      b.activity
        .last20
        .sampleQuality
    ] -
    SAMPLE_QUALITY_ORDER[
      a.activity
        .last20
        .sampleQuality
    ];

  if (
    qualityDifference !== 0
  ) {
    return qualityDifference;
  }

  return a.player.name
    .localeCompare(
      b.player.name,
      "es"
    );
}

// =========================================================
// ELEGIBILIDAD
// =========================================================

function isEligible(
  candidate:
    SquadCandidate,
  config: {
    minMinutes20:
      number;

    requireRecentPresence:
      boolean;
  }
) {
  /*
   * Si todavía no pudimos resolver
   * un rol táctico, no entra en la
   * selección automática.
   */
  if (
    candidate.player.role ===
    "unknown"
  ) {
    return false;
  }

  /*
   * Evitamos incluir jugadores con
   * una muestra demasiado pequeña.
   */
  if (
    candidate.activity
      .last20
      .minutes <
    config.minMinutes20
  ) {
    return false;
  }

  /*
   * Opcionalmente exigimos que haya
   * presencia dentro de los últimos
   * cinco partidos.
   */
  if (
    config.requireRecentPresence &&
    candidate.activity
      .last5
      .squadEntries <=
      0
  ) {
    return false;
  }

  return true;
}

// =========================================================
// API PÚBLICA
// =========================================================

export function selectTacticalSquad(
  players:
    PlayerAnalysis[],
  signals:
    PlayerSignalsResult[],
  config:
    SquadSelectorConfig = {}
):
  SquadSelectorResult {
  const minMinutes20 =
    config.minMinutes20 ??
    DEFAULT_MIN_MINUTES_20;

  const requireRecentPresence =
    config.requireRecentPresence ??
    true;

  const roleLimits = {
    ...DEFAULT_ROLE_LIMITS,

    ...config.roleLimits,
  };

  const roleOverrides =
    config.roleOverrides ??
    {};

  const signalsByPlayer =
    new Map(
      signals.map(
        item => [
          item.player.id,
          item,
        ]
      )
    );

  /*
   * Solo podemos seleccionar jugadores
   * que tengan Player Signals calculadas.
   */
  const candidates:
    SquadCandidate[] =
    [];

  for (
    const player
    of players
  ) {
    const playerSignals =
      signalsByPlayer.get(
        player.player.id
      );

    if (!playerSignals) {
      continue;
    }

    candidates.push(
      toCandidate(
        player,
        playerSignals,
        roleOverrides
      )
    );
  }

  const eligible =
    candidates.filter(
      candidate =>
        isEligible(
          candidate,
          {
            minMinutes20,
            requireRecentPresence,
          }
        )
    );

  const roles:
    SquadRoleSelection[] =
    [];

  const selectedCandidates:
    SquadCandidate[] =
    [];

  /*
   * Seleccionamos por rol utilizando
   * únicamente actividad reciente.
   *
   * No utilizamos rating, goles,
   * asistencias ni ninguna métrica
   * de rendimiento para ordenar.
   */
  for (
    const role
    of Object.keys(
      DEFAULT_ROLE_LIMITS
    ) as TacticalRole[]
  ) {
    const limit =
      roleLimits[
        role
      ];

    const roleCandidates =
      eligible
        .filter(
          candidate =>
            candidate.player
              .role ===
            role
        )
        .sort(
          compareCandidates
        );

    const selected =
      roleCandidates.slice(
        0,
        Math.max(
          0,
          limit
        )
      );

    roles.push({
      role,

      limit,

      candidates:
        roleCandidates.length,

      selected,
    });

    selectedCandidates.push(
      ...selected
    );
  }

  // =======================================================
  // DEDUPLICAR
  // =======================================================

  /*
   * Evitamos duplicados incluso si
   * en el futuro un jugador pudiera
   * entrar en más de una clasificación.
   */
  const uniqueSelected =
    new Map<
      string,
      SquadCandidate
    >();

  for (
    const candidate
    of selectedCandidates
  ) {
    if (
      !uniqueSelected.has(
        candidate.player.id
      )
    ) {
      uniqueSelected.set(
        candidate.player.id,
        candidate
      );
    }
  }

  const finalCandidates =
    [
      ...uniqueSelected.values(),
    ];

  const selectedIds =
    new Set(
      finalCandidates.map(
        candidate =>
          candidate.player.id
      )
    );

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const selectedPlayers =
    players.filter(
      player =>
        selectedIds.has(
          player.player.id
        )
    );

  // =======================================================
  // PLAYER SIGNALS
  // =======================================================

  const selectedSignals =
    finalCandidates.map(
      candidate =>
        candidate.signals
    );

  // =======================================================
  // ROLES TÁCTICOS
  // =======================================================

  /*
   * Guardamos el rol final que utilizó
   * el selector.
   *
   * Este mapa puede enviarse directamente
   * al Matchup Engine para que no vuelva
   * a reducir:
   *
   * Lamine → Attacker
   *
   * cuando sabemos que su rol reciente es:
   *
   * Lamine → right_wide
   */
  const selectedRoles =
    Object.fromEntries(
      finalCandidates.map(
        candidate => [
          candidate.player.id,
          candidate.player.role,
        ]
      )
    ) as Record<
      string,
      TacticalRole
    >;

  return {
    version:
      SQUAD_SELECTOR_VERSION,

    totalPlayersInput:
      players.length,

    totalEligible:
      eligible.length,

    totalSelected:
      finalCandidates.length,

    selectedPlayers,

    selectedSignals,

    selectedRoles,

    roles,

    methodology: {
      startingXiPrediction:
        false,

      performanceScoring:
        "none",

      rankingBasis: [
        "Minutos disputados en los últimos 5 partidos.",
        "Apariciones en los últimos 5 partidos.",
        "Minutos disputados en los últimos 10 partidos.",
        "Apariciones en los últimos 10 partidos.",
        "Minutos disputados en los últimos 20 partidos.",
        "Calidad de muestra por minutos como criterio de desempate.",
      ],

      eligibility: [
        `Mínimo ${minMinutes20} minutos en la ventana de 20 partidos.`,

        requireRecentPresence
          ? "Debe haber aparecido en la convocatoria/datos de al menos uno de los últimos 5 partidos."
          : "No se exige presencia en los últimos 5 partidos.",

        "Debe existir Player Signals para el jugador.",

        "Debe existir un rol táctico clasificable. Los roles enriquecidos mediante formación/grid tienen prioridad sobre la posición general del proveedor.",
      ],

      description:
        "El Squad Selector reduce el conjunto de jugadores utilizando actividad reciente y límites por rol. Cuando existe un rol táctico enriquecido mediante formación/grid, ese rol tiene prioridad sobre la posición general del proveedor. No predice el once titular, no evalúa quién es mejor y no utiliza métricas de rendimiento para ordenar jugadores.",
    },
  };
}