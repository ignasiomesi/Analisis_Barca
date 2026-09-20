"use client";

import {
  useMemo,
  useState,
} from "react";

import type {
  PlayerAnalysis,
  SampleQuality,
} from "@/lib/players/player-engine";

import type {
  PlayerSignal,
  PlayerSignalsResult,
} from "@/lib/players/player-signals";

// =========================================================
// TIPOS
// =========================================================

type TacticalRole =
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

type TeamPlayers = {
  id: string;

  name: string;

  players:
    PlayerAnalysis[];

  signals:
    PlayerSignalsResult[];

  /*
   * Clave:
   * API-Football external player ID
   *
   * Valor:
   * rol táctico reciente seleccionado
   * por Squad Selector.
   */
  selectedRoles:
    Record<
      string,
      string
    >;
};

type PlayersPanelProps = {
  teamA:
    TeamPlayers;

  teamB:
    TeamPlayers;
};

type PlayerGroup =
  | "all"
  | "goalkeepers"
  | "defenders"
  | "midfielders"
  | "attackers";

type PrimarySignal =
  NonNullable<
    PlayerSignal["primary"]
  >;

// =========================================================
// FILTROS
// =========================================================

const FILTERS: {
  key:
    PlayerGroup;

  label:
    string;
}[] = [
  {
    key:
      "all",

    label:
      "Todos",
  },

  {
    key:
      "goalkeepers",

    label:
      "Porteros",
  },

  {
    key:
      "defenders",

    label:
      "Defensas",
  },

  {
    key:
      "midfielders",

    label:
      "Mediocampo",
  },

  {
    key:
      "attackers",

    label:
      "Ataque",
  },
];

// =========================================================
// TEXTO
// =========================================================

function normalizeText(
  value:
    | string
    | null
    | undefined
) {
  return (
    value ??
    ""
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
// ROL TÁCTICO
// =========================================================

function normalizeTacticalRole(
  value:
    | string
    | null
    | undefined
):
  TacticalRole | null {
  if (!value) {
    return null;
  }

  const allowed:
    TacticalRole[] = [
      "goalkeeper",
      "right_back",
      "left_back",
      "centre_back",
      "defensive_midfield",
      "central_midfield",
      "attacking_midfield",
      "right_wide",
      "left_wide",
      "attacker",
      "unknown",
    ];

  if (
    allowed.includes(
      value as TacticalRole
    )
  ) {
    return value as TacticalRole;
  }

  return null;
}

function tacticalRoleLabel(
  role:
    TacticalRole | null
) {
  const labels:
    Record<
      TacticalRole,
      string
    > = {
      goalkeeper:
        "Portero",

      right_back:
        "Lateral derecho",

      left_back:
        "Lateral izquierdo",

      centre_back:
        "Defensa central",

      defensive_midfield:
        "Mediocentro defensivo",

      central_midfield:
        "Mediocampista central",

      attacking_midfield:
        "Mediapunta",

      right_wide:
        "Extremo derecho",

      left_wide:
        "Extremo izquierdo",

      attacker:
        "Delantero",

      unknown:
        "Rol no clasificado",
    };

  if (!role) {
    return null;
  }

  return labels[
    role
  ];
}

// =========================================================
// POSICIÓN BASE
// =========================================================

function positionLabel(
  position:
    string | null
) {
  const normalized =
    normalizeText(
      position
    );

  const labels:
    Record<
      string,
      string
    > = {
      goalkeeper:
        "Portero",

      defender:
        "Defensa",

      midfielder:
        "Mediocampista",

      attacker:
        "Delantero",

      "centre back":
        "Defensa central",

      "center back":
        "Defensa central",

      "left back":
        "Lateral izquierdo",

      "right back":
        "Lateral derecho",

      "defensive midfield":
        "Mediocentro defensivo",

      "central midfield":
        "Mediocampista central",

      "attacking midfield":
        "Mediapunta",

      "left midfield":
        "Banda izquierda",

      "right midfield":
        "Banda derecha",

      striker:
        "Delantero",

      "centre forward":
        "Delantero",

      "center forward":
        "Delantero",
    };

  return (
    labels[
      normalized
    ] ??
    position ??
    "Posición no disponible"
  );
}

function displayPosition({
  tacticalRole,
  providerPosition,
}: {
  tacticalRole:
    TacticalRole | null;

  providerPosition:
    string | null;
}) {
  /*
   * El rol táctico tiene prioridad.
   *
   * Si no tenemos una observación táctica
   * útil, usamos la posición base del
   * proveedor.
   */
  if (
    tacticalRole &&
    tacticalRole !==
      "unknown"
  ) {
    return (
      tacticalRoleLabel(
        tacticalRole
      ) ??
      positionLabel(
        providerPosition
      )
    );
  }

  return positionLabel(
    providerPosition
  );
}

// =========================================================
// GRUPO DEL JUGADOR
// =========================================================

function playerGroup({
  tacticalRole,
  position,
}: {
  tacticalRole:
    TacticalRole | null;

  position:
    string | null;
}):
  Exclude<
    PlayerGroup,
    "all"
  > {
  /*
   * Primero utilizamos el rol táctico.
   */
  if (
    tacticalRole ===
    "goalkeeper"
  ) {
    return "goalkeepers";
  }

  if (
    tacticalRole ===
      "right_back" ||
    tacticalRole ===
      "left_back" ||
    tacticalRole ===
      "centre_back"
  ) {
    return "defenders";
  }

  if (
    tacticalRole ===
      "defensive_midfield" ||
    tacticalRole ===
      "central_midfield" ||
    tacticalRole ===
      "attacking_midfield"
  ) {
    return "midfielders";
  }

  if (
    tacticalRole ===
      "right_wide" ||
    tacticalRole ===
      "left_wide" ||
    tacticalRole ===
      "attacker"
  ) {
    return "attackers";
  }

  /*
   * Fallback:
   * posición general de API-Football.
   */
  const normalized =
    normalizeText(
      position
    );

  if (
    normalized.includes(
      "goalkeeper"
    ) ||
    normalized.includes(
      "keeper"
    )
  ) {
    return "goalkeepers";
  }

  if (
    normalized.includes(
      "back"
    ) ||
    normalized.includes(
      "defender"
    )
  ) {
    return "defenders";
  }

  if (
    normalized.includes(
      "midfield"
    )
  ) {
    return "midfielders";
  }

  return "attackers";
}

// =========================================================
// SAMPLE QUALITY
// =========================================================

function sampleQualityLabel(
  quality:
    SampleQuality
) {
  const labels:
    Record<
      SampleQuality,
      string
    > = {
      unavailable:
        "Sin muestra",

      very_low:
        "Muestra muy baja",

      low:
        "Muestra baja",

      moderate:
        "Muestra media",

      strong:
        "Muestra fuerte",
    };

  return labels[
    quality
  ];
}

function sampleQualityClasses(
  quality:
    SampleQuality
) {
  if (
    quality ===
    "strong"
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (
    quality ===
      "moderate"
  ) {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }

  if (
    quality ===
      "low" ||
    quality ===
      "very_low"
  ) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-500";
}

// =========================================================
// SIGNALS
// =========================================================

function findSignal(
  result:
    PlayerSignalsResult,
  key:
    string
) {
  return (
    result.signals.find(
      signal =>
        signal.key ===
        key
    ) ??
    null
  );
}

function primarySignal(
  result:
    PlayerSignalsResult,
  key:
    string
):
  PrimarySignal | null {
  const signal =
    findSignal(
      result,
      key
    );

  return (
    signal?.primary ??
    null
  );
}

// =========================================================
// MÉTRICAS SEGÚN ROL
// =========================================================

function preferredSignalKeys({
  tacticalRole,
  position,
}: {
  tacticalRole:
    TacticalRole | null;

  position:
    string | null;
}) {
  // =======================================================
  // ROL TÁCTICO
  // =======================================================

  if (
    tacticalRole ===
    "goalkeeper"
  ) {
    return [
      "goalkeeping",
      "possession_security",
      "defensive_activity",
    ];
  }

  if (
    tacticalRole ===
    "centre_back"
  ) {
    return [
      "duel_strength",
      "defensive_activity",
      "possession_security",
    ];
  }

  if (
    tacticalRole ===
      "right_back" ||
    tacticalRole ===
      "left_back"
  ) {
    return [
      "ball_progression",
      "duel_strength",
      "defensive_activity",
    ];
  }

  if (
    tacticalRole ===
    "defensive_midfield"
  ) {
    return [
      "possession_security",
      "ball_progression",
      "duel_strength",
    ];
  }

  if (
    tacticalRole ===
    "central_midfield"
  ) {
    return [
      "ball_progression",
      "creation",
      "possession_security",
    ];
  }

  if (
    tacticalRole ===
    "attacking_midfield"
  ) {
    return [
      "creation",
      "shooting_threat",
      "ball_progression",
    ];
  }

  if (
    tacticalRole ===
      "right_wide" ||
    tacticalRole ===
      "left_wide"
  ) {
    return [
      "shooting_threat",
      "creation",
      "dribbling",
    ];
  }

  if (
    tacticalRole ===
    "attacker"
  ) {
    return [
      "shooting_threat",
      "creation",
      "dribbling",
    ];
  }

  // =======================================================
  // FALLBACK POR POSICIÓN GENERAL
  // =======================================================

  const normalized =
    normalizeText(
      position
    );

  if (
    normalized.includes(
      "goalkeeper"
    )
  ) {
    return [
      "goalkeeping",
      "possession_security",
      "defensive_activity",
    ];
  }

  if (
    normalized.includes(
      "centre back"
    ) ||
    normalized.includes(
      "center back"
    ) ||
    normalized.includes(
      "defender"
    )
  ) {
    return [
      "duel_strength",
      "defensive_activity",
      "possession_security",
    ];
  }

  if (
    normalized.includes(
      "left back"
    ) ||
    normalized.includes(
      "right back"
    )
  ) {
    return [
      "ball_progression",
      "duel_strength",
      "defensive_activity",
    ];
  }

  if (
    normalized.includes(
      "central midfield"
    ) ||
    normalized.includes(
      "defensive midfield"
    ) ||
    normalized.includes(
      "midfielder"
    )
  ) {
    return [
      "ball_progression",
      "creation",
      "possession_security",
    ];
  }

  if (
    normalized.includes(
      "attacking midfield"
    )
  ) {
    return [
      "creation",
      "shooting_threat",
      "ball_progression",
    ];
  }

  return [
    "shooting_threat",
    "creation",
    "dribbling",
  ];
}

function compactMetricLabel(
  key:
    string
) {
  const labels:
    Record<
      string,
      string
    > = {
      shooting_threat:
        "Tiro",

      creation:
        "Creación",

      ball_progression:
        "Progresión",

      possession_security:
        "Posesión",

      dribbling:
        "Regate",

      duel_strength:
        "Duelos",

      defensive_activity:
        "Defensa",

      discipline:
        "Disciplina",

      goalkeeping:
        "Portería",
    };

  return (
    labels[
      key
    ] ??
    key
  );
}

function signalSuffix(
  key:
    string
) {
  if (
    key ===
      "duel_strength" ||
    key ===
      "possession_security"
  ) {
    return "%";
  }

  return "";
}

// =========================================================
// TENDENCIAS
// =========================================================

function trendSymbol(
  signal:
    PrimarySignal | null
) {
  const direction =
    signal
      ?.trend5Vs20
      .direction;

  if (
    direction ===
    "up"
  ) {
    return "↑";
  }

  if (
    direction ===
    "down"
  ) {
    return "↓";
  }

  if (
    direction ===
    "stable"
  ) {
    return "→";
  }

  return "—";
}

function trendClasses(
  signal:
    PrimarySignal | null
) {
  const direction =
    signal
      ?.trend5Vs20
      .direction;

  /*
   * ↑ y ↓ solamente describen
   * cambio estadístico.
   */
  if (
    direction ===
      "up" ||
    direction ===
      "down"
  ) {
    return "text-blue-600";
  }

  return "text-slate-400";
}

function trendText(
  direction:
    string | undefined
) {
  if (
    direction ===
    "up"
  ) {
    return "al alza";
  }

  if (
    direction ===
    "down"
  ) {
    return "a la baja";
  }

  if (
    direction ===
    "stable"
  ) {
    return "estable";
  }

  return "sin tendencia";
}

// =========================================================
// FORMATO
// =========================================================

function formatValue(
  value:
    number | null,
  suffix = ""
) {
  if (
    value ===
    null
  ) {
    return "N/D";
  }

  return `${value}${suffix}`;
}

// =========================================================
// RESUMEN DETERMINISTA
// =========================================================

function naturalList(
  items:
    string[]
) {
  if (
    items.length ===
    0
  ) {
    return "";
  }

  if (
    items.length ===
    1
  ) {
    return items[0];
  }

  if (
    items.length ===
    2
  ) {
    return `${items[0]} y ${items[1]}`;
  }

  return `${
    items
      .slice(
        0,
        -1
      )
      .join(
        ", "
      )
  } y ${
    items[
      items.length -
      1
    ]
  }`;
}

function capitalize(
  value:
    string
) {
  if (!value) {
    return value;
  }

  return (
    value
      .charAt(
        0
      )
      .toUpperCase() +
    value.slice(
      1
    )
  );
}

function summaryMetricName(
  key:
    string
) {
  const labels:
    Record<
      string,
      string
    > = {
      shooting_threat:
        "actividad de tiro",

      creation:
        "creación",

      ball_progression:
        "progresión",

      possession_security:
        "seguridad en posesión",

      dribbling:
        "regate",

      duel_strength:
        "porcentaje de duelos ganados",

      defensive_activity:
        "actividad defensiva",

      discipline:
        "disciplina",

      goalkeeping:
        "actividad en portería",
    };

  return (
    labels[
      key
    ] ??
    key
  );
}

function risingMetricPhrase(
  key:
    string
) {
  const phrases:
    Record<
      string,
      string
    > = {
      shooting_threat:
        "mayor actividad de tiro",

      creation:
        "mayor creación",

      ball_progression:
        "mayor progresión",

      possession_security:
        "mayor seguridad en posesión",

      dribbling:
        "más regates exitosos",

      duel_strength:
        "mayor porcentaje de duelos ganados",

      defensive_activity:
        "mayor actividad defensiva",

      discipline:
        "mayor registro disciplinario",

      goalkeeping:
        "mayor actividad en portería",
    };

  return (
    phrases[
      key
    ] ??
    `mayor ${summaryMetricName(
      key
    )}`
  );
}

function playerSummary(
  result:
    PlayerSignalsResult,
  tacticalRole:
    TacticalRole | null,
  position:
    string | null
) {
  const keys =
    preferredSignalKeys({
      tacticalRole,
      position,
    });

  const states =
    keys
      .map(
        key => ({
          key,

          signal:
            primarySignal(
              result,
              key
            ),
        })
      )
      .filter(
        item =>
          item.signal !==
          null
      );

  const rising =
    states.filter(
      item =>
        item.signal
          ?.trend5Vs20
          .direction ===
        "up"
    );

  const falling =
    states.filter(
      item =>
        item.signal
          ?.trend5Vs20
          .direction ===
        "down"
    );

  const stable =
    states.filter(
      item =>
        item.signal
          ?.trend5Vs20
          .direction ===
        "stable"
    );

  const risingPhrases =
    rising
      .slice(
        0,
        2
      )
      .map(
        item =>
          risingMetricPhrase(
            item.key
          )
      );

  const fallingNames =
    falling
      .slice(
        0,
        2
      )
      .map(
        item =>
          summaryMetricName(
            item.key
          )
      );

  const stableNames =
    stable
      .slice(
        0,
        2
      )
      .map(
        item =>
          summaryMetricName(
            item.key
          )
      );

  if (
    risingPhrases.length >
      0 &&
    fallingNames.length >
      0
  ) {
    return `${
      capitalize(
        naturalList(
          risingPhrases
        )
      )
    } recientemente; ${
      naturalList(
        fallingNames
      )
    } por debajo de la ventana de 20 partidos.`;
  }

  if (
    fallingNames.length >
      0 &&
    stableNames.length >
      0
  ) {
    const stableText =
      stableNames.length ===
      1
        ? `${naturalList(
            stableNames
          )} estable`
        : `${naturalList(
            stableNames
          )} estables`;

    return `${
      capitalize(
        naturalList(
          fallingNames
        )
      )
    } por debajo de la ventana de 20 partidos; ${stableText}.`;
  }

  if (
    risingPhrases.length >
      0 &&
    stableNames.length >
      0
  ) {
    const stableText =
      stableNames.length ===
      1
        ? `${naturalList(
            stableNames
          )} estable`
        : `${naturalList(
            stableNames
          )} estables`;

    return `${
      capitalize(
        naturalList(
          risingPhrases
        )
      )
    } recientemente; ${stableText}.`;
  }

  if (
    risingPhrases.length >
    0
  ) {
    return `${
      capitalize(
        naturalList(
          risingPhrases
        )
      )
    } en la ventana reciente.`;
  }

  if (
    fallingNames.length >
    0
  ) {
    return `${
      capitalize(
        naturalList(
          fallingNames
        )
      )
    } ${
      fallingNames.length ===
      1
        ? "muestra"
        : "muestran"
    } menor nivel reciente respecto de la ventana de 20 partidos.`;
  }

  if (
    stableNames.length >
    0
  ) {
    return `${
      capitalize(
        naturalList(
          stableNames
        )
      )
    } ${
      stableNames.length ===
      1
        ? "se mantiene relativamente estable"
        : "se mantienen relativamente estables"
    }.`;
  }

  return "No hay suficientes datos recientes para definir una tendencia clara.";
}

// =========================================================
// PANEL
// =========================================================

export default function PlayersPanel({
  teamA,
  teamB,
}: PlayersPanelProps) {
  const [
    activeTeamId,
    setActiveTeamId,
  ] =
    useState(
      teamA.id
    );

  const [
    activeGroup,
    setActiveGroup,
  ] =
    useState<PlayerGroup>(
      "all"
    );

  const [
    expandedPlayerId,
    setExpandedPlayerId,
  ] =
    useState<
      string | null
    >(
      null
    );

  const activeTeam =
    activeTeamId ===
    teamA.id
      ? teamA
      : teamB;

  const signalsByPlayer =
    useMemo(
      () =>
        new Map(
          activeTeam
            .signals
            .map(
              item => [
                String(
                  item.player.id
                ),
                item,
              ]
            )
        ),
      [
        activeTeam.signals,
      ]
    );

  const visiblePlayers =
    useMemo(
      () =>
        [
          ...activeTeam.players,
        ]
          .filter(
            player => {
              if (
                activeGroup ===
                "all"
              ) {
                return true;
              }

              const tacticalRole =
                normalizeTacticalRole(
                  activeTeam
                    .selectedRoles[
                      String(
                        player
                          .player
                          .id
                      )
                    ]
                );

              return (
                playerGroup({
                  tacticalRole,

                  position:
                    player
                      .player
                      .position,
                }) ===
                activeGroup
              );
            }
          )
          .sort(
            (
              a,
              b
            ) =>
              b.windows
                .last20
                .minutes -
              a.windows
                .last20
                .minutes
          ),
      [
        activeTeam.players,
        activeTeam.selectedRoles,
        activeGroup,
      ]
    );

  function changeTeam(
    teamId:
      string
  ) {
    setActiveTeamId(
      teamId
    );

    setActiveGroup(
      "all"
    );

    setExpandedPlayerId(
      null
    );
  }

  return (
    <section className="mt-12">

      {/* ===================================================
          HEADER
      =================================================== */}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">

        <div>

          <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600">
            Jugadores
          </p>

          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
            Resumen individual
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Señales principales, actividad
            reciente, rol táctico observado y
            calidad de muestra. Abre un jugador
            cuando necesites revisar sus ventanas
            completas.
          </p>

          <p className="mt-2 text-xs text-slate-500">
            ↑ aumentó · ↓ disminuyó · → estable.
            Las flechas describen cambios
            estadísticos, no indican
            automáticamente mejor o peor
            rendimiento.
          </p>

        </div>

        {/* EQUIPOS */}

        <div className="flex w-fit rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">

          <button
            type="button"
            onClick={() =>
              changeTeam(
                teamA.id
              )
            }
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTeamId ===
              teamA.id
                ? "bg-slate-950 text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-950"
            }`}
          >
            {teamA.name}
          </button>

          <button
            type="button"
            onClick={() =>
              changeTeam(
                teamB.id
              )
            }
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTeamId ===
              teamB.id
                ? "bg-slate-950 text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-950"
            }`}
          >
            {teamB.name}
          </button>

        </div>

      </div>

      {/* ===================================================
          FILTROS
      =================================================== */}

      <div className="mt-6 flex flex-wrap gap-2">

        {FILTERS.map(
          filter => (
            <button
              key={
                filter.key
              }
              type="button"
              onClick={() => {
                setActiveGroup(
                  filter.key
                );

                setExpandedPlayerId(
                  null
                );
              }}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                activeGroup ===
                filter.key
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                  : "border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              }`}
            >
              {
                filter.label
              }
            </button>
          )
        )}

      </div>

      {/* ===================================================
          RESUMEN
      =================================================== */}

      <div className="mt-5 flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50/70 px-5 py-4">

        <div>

          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Equipo seleccionado
          </p>

          <p className="mt-1 text-lg font-black text-slate-950">
            {activeTeam.name}
          </p>

        </div>

        <div className="text-right">

          <p className="text-xs font-medium text-slate-500">
            Mostrando
          </p>

          <p className="text-2xl font-black text-slate-950">
            {
              visiblePlayers.length
            }
          </p>

        </div>

      </div>

      {/* ===================================================
          GRID
      =================================================== */}

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">

        {visiblePlayers.map(
          player => {
            const playerId =
              String(
                player.player.id
              );

            const result =
              signalsByPlayer.get(
                playerId
              );

            if (!result) {
              return null;
            }

            const tacticalRole =
              normalizeTacticalRole(
                activeTeam
                  .selectedRoles[
                    playerId
                  ]
              );

            const expanded =
              expandedPlayerId ===
              playerId;

            const preferredKeys =
              preferredSignalKeys({
                tacticalRole,

                position:
                  player
                    .player
                    .position,
              });

            const compactSignals =
              preferredKeys
                .map(
                  key => ({
                    key,

                    signal:
                      primarySignal(
                        result,
                        key
                      ),
                  })
                )
                .filter(
                  item =>
                    item.signal !==
                    null
                )
                .slice(
                  0,
                  3
                );

            return (
              <article
                key={
                  playerId
                }
                className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md ${
                  expanded
                    ? "md:col-span-2 xl:col-span-3"
                    : ""
                }`}
              >

                {/* CABECERA */}

                <div className="flex items-start justify-between gap-4">

                  <div className="min-w-0">

                    <h3 className="truncate text-lg font-black text-slate-950">
                      {
                        player
                          .player
                          .name
                      }
                    </h3>

                    <p className="mt-1 text-sm font-medium text-slate-600">
                      {displayPosition({
                        tacticalRole,

                        providerPosition:
                          player
                            .player
                            .position,
                      })}
                    </p>

                    {tacticalRole &&
                    tacticalRole !==
                      "unknown" ? (
                      <p className="mt-1 text-[11px] text-slate-400">
                        Posición base:{" "}
                        {positionLabel(
                          player
                            .player
                            .position
                        )}
                      </p>
                    ) : null}

                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPlayerId(
                        expanded
                          ? null
                          : playerId
                      )
                    }
                    className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {expanded
                      ? "Cerrar"
                      : "Detalle"}
                  </button>

                </div>

                {/* BADGES */}

                <div className="mt-4 flex flex-wrap gap-2">

                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                    {
                      player
                        .windows
                        .last20
                        .minutes
                    }{" "}
                    min
                  </span>

                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${sampleQualityClasses(
                      player
                        .windows
                        .last20
                        .sampleQuality
                    )}`}
                  >
                    {sampleQualityLabel(
                      player
                        .windows
                        .last20
                        .sampleQuality
                    )}
                  </span>

                  {tacticalRole &&
                  tacticalRole !==
                    "unknown" ? (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                      Rol táctico
                    </span>
                  ) : null}

                </div>

                {/* MÉTRICAS COMPACTAS */}

                <div className="mt-5 space-y-2">

                  {compactSignals.map(
                    ({
                      key,
                      signal,
                    }) => (
                      <CompactMetric
                        key={
                          key
                        }
                        label={
                          compactMetricLabel(
                            key
                          )
                        }
                        signal={
                          signal
                        }
                        suffix={
                          signalSuffix(
                            key
                          )
                        }
                      />
                    )
                  )}

                </div>

                {/* RESUMEN */}

                <div className="mt-5 border-t border-slate-200 pt-4">

                  <p className="text-xs font-black uppercase tracking-wider text-blue-600">
                    Resumen reciente
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {playerSummary(
                      result,
                      tacticalRole,
                      player
                        .player
                        .position
                    )}
                  </p>

                </div>

                {/* =================================================
                    DETALLE
                ================================================= */}

                {expanded && (
                  <PlayerDetail
                    player={
                      player
                    }
                    signals={
                      result
                    }
                    tacticalRole={
                      tacticalRole
                    }
                  />
                )}

              </article>
            );
          }
        )}

      </div>

      {visiblePlayers.length ===
        0 && (
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          No hay jugadores
          disponibles para este
          filtro.
        </div>
      )}

    </section>
  );
}

// =========================================================
// MÉTRICA COMPACTA
// =========================================================

function CompactMetric({
  label,
  signal,
  suffix,
}: {
  label:
    string;

  signal:
    PrimarySignal | null;

  suffix:
    string;
}) {
  const coverage =
    signal
      ?.last20
      .coveragePct ??
    null;

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">

      <div>

        <p className="text-xs font-medium text-slate-500">
          {label}
        </p>

        {coverage !==
          null &&
          coverage < 100 && (
            <p className="mt-1 text-[11px] font-semibold text-amber-600">
              Cobertura{" "}
              {coverage}%
            </p>
          )}

      </div>

      <div className="flex items-center gap-3">

        <span className="font-black text-slate-950">
          {formatValue(
            signal
              ?.last20
              .value ??
              null,
            suffix
          )}
        </span>

        <span
          className={`text-lg font-black ${trendClasses(
            signal
          )}`}
        >
          {trendSymbol(
            signal
          )}
        </span>

      </div>

    </div>
  );
}

// =========================================================
// DETALLE
// =========================================================

function PlayerDetail({
  player,
  signals,
  tacticalRole,
}: {
  player:
    PlayerAnalysis;

  signals:
    PlayerSignalsResult;

  tacticalRole:
    TacticalRole | null;
}) {
  const detailSignals =
    [
      {
        key:
          "shooting_threat",

        label:
          "Amenaza de tiro",
      },

      {
        key:
          "creation",

        label:
          "Creación",
      },

      {
        key:
          "ball_progression",

        label:
          "Progresión",
      },

      {
        key:
          "possession_security",

        label:
          "Seguridad en posesión",
      },

      {
        key:
          "dribbling",

        label:
          "Regate",
      },

      {
        key:
          "duel_strength",

        label:
          "Duelos",
      },

      {
        key:
          "defensive_activity",

        label:
          "Actividad defensiva",
      },

      {
        key:
          "goalkeeping",

        label:
          "Portería",
      },
    ]
      .map(
        item => ({
          ...item,

          signal:
            primarySignal(
              signals,
              item.key
            ),
        })
      )
      .filter(
        item =>
          item.signal !==
          null
      );

  return (
    <div className="mt-6 border-t border-slate-200 pt-6">

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">

        <div>

          <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">
            Detalle
          </p>

          <h4 className="mt-1 font-black text-slate-950">
            Evolución reciente
          </h4>

          <p className="mt-1 text-sm text-slate-500">
            Comparación entre últimos
            5, 10 y 20 partidos.
          </p>

        </div>

        <div className="text-left sm:text-right">

          <p className="text-xs font-semibold text-slate-700">
            {displayPosition({
              tacticalRole,

              providerPosition:
                player
                  .player
                  .position,
            })}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Las flechas describen
            cambio estadístico.
          </p>

        </div>

      </div>

      {/* TABLA */}

      <div className="mt-5 overflow-x-auto">

        <table className="w-full min-w-[700px] border-separate border-spacing-y-2 text-sm">

          <thead>

            <tr className="text-left text-xs uppercase tracking-wider text-slate-500">

              <th className="px-4 py-2">
                Señal
              </th>

              <th className="px-4 py-2">
                Últ. 5
              </th>

              <th className="px-4 py-2">
                Últ. 10
              </th>

              <th className="px-4 py-2">
                Últ. 20
              </th>

              <th className="px-4 py-2">
                Tendencia
              </th>

              <th className="px-4 py-2">
                Cobertura
              </th>

            </tr>

          </thead>

          <tbody>

            {detailSignals.map(
              ({
                key,
                label,
                signal,
              }) => {
                const suffix =
                  signalSuffix(
                    key
                  );

                return (
                  <tr
                    key={
                      key
                    }
                    className="bg-slate-50"
                  >

                    <td className="rounded-l-xl border-y border-l border-slate-200 px-4 py-3 font-semibold text-slate-700">
                      {label}
                    </td>

                    <td className="border-y border-slate-200 px-4 py-3 text-slate-700">
                      {formatValue(
                        signal
                          ?.last5
                          .value ??
                          null,
                        suffix
                      )}
                    </td>

                    <td className="border-y border-slate-200 px-4 py-3 text-slate-700">
                      {formatValue(
                        signal
                          ?.last10
                          .value ??
                          null,
                        suffix
                      )}
                    </td>

                    <td className="border-y border-slate-200 px-4 py-3 font-black text-slate-950">
                      {formatValue(
                        signal
                          ?.last20
                          .value ??
                          null,
                        suffix
                      )}
                    </td>

                    <td className="border-y border-slate-200 px-4 py-3">

                      <span
                        className={`font-semibold ${trendClasses(
                          signal
                        )}`}
                      >
                        {trendSymbol(
                          signal
                        )}{" "}
                        {trendText(
                          signal
                            ?.trend5Vs20
                            .direction
                        )}
                      </span>

                    </td>

                    <td className="rounded-r-xl border-y border-r border-slate-200 px-4 py-3 text-slate-500">
                      {signal
                        ?.last20
                        .coveragePct ??
                        "?"}
                      %
                    </td>

                  </tr>
                );
              }
            )}

          </tbody>

        </table>

      </div>

      {/* MINUTOS */}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">

        <WindowCard
          label="Últimos 5"
          minutes={
            player
              .windows
              .last5
              .minutes
          }
          appearances={
            player
              .windows
              .last5
              .appearances
          }
        />

        <WindowCard
          label="Últimos 10"
          minutes={
            player
              .windows
              .last10
              .minutes
          }
          appearances={
            player
              .windows
              .last10
              .appearances
          }
        />

        <WindowCard
          label="Últimos 20"
          minutes={
            player
              .windows
              .last20
              .minutes
          }
          appearances={
            player
              .windows
              .last20
              .appearances
          }
        />

      </div>

    </div>
  );
}

// =========================================================
// WINDOW CARD
// =========================================================

function WindowCard({
  label,
  minutes,
  appearances,
}: {
  label:
    string;

  minutes:
    number;

  appearances:
    number;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

      <p className="text-xs font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-lg font-black text-slate-950">
        {minutes} min
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {appearances} apariciones
      </p>

    </div>
  );
}