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
// RESUMEN RECIENTE
// =========================================================

function recentSummaryStatusLabel(
  status:
    string
) {
  if (
    status ===
    "available"
  ) {
    return "Resumen disponible";
  }

  if (
    status ===
    "limited"
  ) {
    return "Lectura con cautela";
  }

  return "Datos insuficientes";
}

function recentSummaryStatusClasses(
  status:
    string
) {
  if (
    status ===
    "available"
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (
    status ===
    "limited"
  ) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-500";
}

function reliabilityLabel(
  reliability:
    string
) {
  if (
    reliability ===
    "sufficient_coverage"
  ) {
    return "Cobertura suficiente";
  }

  if (
    reliability ===
    "low_coverage"
  ) {
    return "Cobertura limitada";
  }

  return "Fiabilidad no disponible";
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
      "attacking midfield"
    )
  ) {
    return [
      "creation",
      "shooting_threat",
      "ball_progression",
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
            calidad de muestra. Cada jugador
            incluye una lectura reciente construida
            automáticamente desde sus ventanas de
            5, 10 y 20 partidos.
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

            const recentSummary =
              result
                .recentSummary;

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

                {/* =================================================
                    RESUMEN RECIENTE
                ================================================= */}

                <div className="mt-5 border-t border-slate-200 pt-5">

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">

                    <p className="text-xs font-black uppercase tracking-[0.16em] text-blue-600">
                      Resumen reciente
                    </p>

                    <span
                      className={`w-fit rounded-full border px-2.5 py-1 text-[10px] font-bold ${recentSummaryStatusClasses(
                        recentSummary
                          .status
                      )}`}
                    >
                      {recentSummaryStatusLabel(
                        recentSummary
                          .status
                      )}
                    </span>

                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-700">
                    {
                      recentSummary
                        .text
                    }
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">

                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                      Referencia: últimos 20
                    </span>

                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                      Cobertura:{" "}
                      {
                        recentSummary
                          .coveragePct ??
                        "N/D"
                      }
                      {
                        recentSummary
                          .coveragePct !==
                        null
                          ? "%"
                          : ""
                      }
                    </span>

                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                      {sampleQualityLabel(
                        recentSummary
                          .sampleQuality
                      )}
                    </span>

                  </div>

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

  const recentSummary =
    signals
      .recentSummary;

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

      {/* ===================================================
          EVIDENCIA DEL RESUMEN
      =================================================== */}

      {recentSummary
        .highlights
        .length >
        0 && (
        <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-5">

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">

            <div>

              <p className="text-xs font-black uppercase tracking-[0.16em] text-blue-700">
                Evidencia del resumen
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Señales utilizadas para
                construir la lectura reciente.
              </p>

            </div>

            <span
              className={`w-fit rounded-full border px-3 py-1.5 text-[11px] font-bold ${recentSummaryStatusClasses(
                recentSummary
                  .status
              )}`}
            >
              {reliabilityLabel(
                recentSummary
                  .reliability
              )}
            </span>

          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">

            {recentSummary
              .highlights
              .map(
                highlight => (
                  <div
                    key={`${highlight.signalKey}:${highlight.metric}`}
                    className="rounded-xl border border-blue-100 bg-white p-4"
                  >

                    <p className="text-xs font-black uppercase tracking-wider text-blue-600">
                      {
                        highlight
                          .signalLabel
                      }
                    </p>

                    <p className="mt-2 text-sm font-bold text-slate-950">
                      {
                        highlight
                          .metricLabel
                      }
                    </p>

                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      {
                        highlight
                          .text
                      }
                    </p>

                  </div>
                )
              )}

          </div>

        </div>
      )}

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