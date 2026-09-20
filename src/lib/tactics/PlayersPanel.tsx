"use client";

import {
  useMemo,
  useState,
} from "react";

import type {
  PlayerAnalysis,
  PlayerMetric,
  PlayerTrend,
  SampleQuality,
} from "@/lib/players/player-engine";

import type {
  PlayerSignal,
  PlayerSignalsResult,
} from "@/lib/players/player-signals";

// =========================================================
// TIPOS
// =========================================================

type TeamPlayers = {
  id: string;

  name: string;

  players:
    PlayerAnalysis[];

  signals:
    PlayerSignalsResult[];
};

type PlayersPanelProps = {
  teamA:
    TeamPlayers;

  teamB:
    TeamPlayers;
};

// =========================================================
// TRADUCCIONES
// =========================================================

function positionLabel(
  position:
    string | null
) {
  const normalized =
    position
      ?.trim()
      .toLowerCase() ??
    "";

  const labels:
    Record<
      string,
      string
    > = {
      goalkeeper:
        "Portero",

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
        "Mediocampista ofensivo",

      "left midfield":
        "Banda izquierda",

      "right midfield":
        "Banda derecha",

      attacker:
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
    return "border-emerald-800 bg-emerald-950/40 text-emerald-300";
  }

  if (
    quality ===
    "moderate"
  ) {
    return "border-sky-800 bg-sky-950/40 text-sky-300";
  }

  if (
    quality ===
      "low" ||
    quality ===
      "very_low"
  ) {
    return "border-amber-800 bg-amber-950/40 text-amber-300";
  }

  return "border-neutral-700 bg-neutral-900 text-neutral-400";
}

// =========================================================
// TENDENCIAS
// =========================================================

function trendSymbol(
  trend:
    PlayerTrend | null
) {
  if (
    !trend ||
    trend.direction ===
      "unavailable"
  ) {
    return "—";
  }

  if (
    trend.direction ===
    "up"
  ) {
    return "↑";
  }

  if (
    trend.direction ===
    "down"
  ) {
    return "↓";
  }

  return "→";
}

function trendClasses(
  trend:
    PlayerTrend | null
) {
  if (!trend) {
    return "text-neutral-500";
  }

  if (
    trend.direction ===
    "up"
  ) {
    return "text-emerald-400";
  }

  if (
    trend.direction ===
    "down"
  ) {
    return "text-amber-400";
  }

  return "text-neutral-400";
}

// =========================================================
// FORMATOS
// =========================================================

function formatMetric(
  metric:
    PlayerMetric | null,
  suffix = ""
) {
  if (
    !metric ||
    metric.value === null
  ) {
    return "N/D";
  }

  return `${
    metric.value
  }${suffix}`;
}

function findSignal(
  signals:
    PlayerSignalsResult,
  key: string
) {
  return (
    signals.signals.find(
      signal =>
        signal.key === key
    ) ??
    null
  );
}

function signalPrimary(
  signal:
    PlayerSignal | null
) {
  if (
    !signal ||
    !signal.primary
  ) {
    return null;
  }

  return signal.primary;
}

// =========================================================
// RESUMEN AUTOMÁTICO
// =========================================================

function playerSummary(
  signals:
    PlayerSignalsResult
) {
  const shooting =
    signalPrimary(
      findSignal(
        signals,
        "shooting_threat"
      )
    );

  const creation =
    signalPrimary(
      findSignal(
        signals,
        "creation"
      )
    );

  const progression =
    signalPrimary(
      findSignal(
        signals,
        "ball_progression"
      )
    );

  const pieces:
    string[] = [];

  if (
    shooting
      ?.trend5Vs20
      .direction ===
    "up"
  ) {
    pieces.push(
      "mayor actividad reciente en tiro"
    );
  }

  if (
    creation
      ?.trend5Vs20
      .direction ===
    "up"
  ) {
    pieces.push(
      "creación reciente al alza"
    );
  }

  if (
    progression
      ?.trend5Vs20
      .direction ===
    "up"
  ) {
    pieces.push(
      "progresión reciente al alza"
    );
  }

  if (
    pieces.length === 0
  ) {
    if (
      shooting
        ?.trend5Vs20
        .direction ===
        "stable" ||
      creation
        ?.trend5Vs20
        .direction ===
        "stable"
    ) {
      return "Rendimiento reciente relativamente estable en las señales disponibles.";
    }

    return "Sin una tendencia reciente clara con los datos disponibles.";
  }

  const text =
    pieces
      .slice(
        0,
        2
      )
      .join(" y ");

  return `${
    text
      .charAt(0)
      .toUpperCase()
  }${text.slice(
    1
  )}.`;
}

// =========================================================
// COMPONENTE PRINCIPAL
// =========================================================

export default function PlayersPanel({
  teamA,
  teamB,
}: PlayersPanelProps) {
  const [
    activeTeamId,
    setActiveTeamId,
  ] = useState(
    teamA.id
  );

  const [
    expandedPlayerId,
    setExpandedPlayerId,
  ] = useState<
    string | null
  >(null);

  const activeTeam =
    activeTeamId ===
    teamA.id
      ? teamA
      : teamB;

  const signalsByPlayer =
    useMemo(
      () =>
        new Map(
          activeTeam.signals.map(
            item => [
              item.player.id,
              item,
            ]
          )
        ),
      [
        activeTeam.signals,
      ]
    );

  const sortedPlayers =
    useMemo(
      () =>
        [
          ...activeTeam.players,
        ].sort(
          (a, b) =>
            b.windows
              .last20
              .minutes -
            a.windows
              .last20
              .minutes
        ),
      [
        activeTeam.players,
      ]
    );

  return (
    <section className="mt-10">
      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neutral-500">
            Jugadores
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            Resumen individual
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">
            Vista resumida de actividad,
            señales y tendencias recientes.
            Abre un jugador para comparar
            sus ventanas de 5, 10 y 20
            partidos.
          </p>
        </div>

        {/* TEAM SWITCH */}

        <div className="flex w-fit rounded-2xl border border-neutral-800 bg-neutral-900 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveTeamId(
                teamA.id
              );

              setExpandedPlayerId(
                null
              );
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTeamId ===
              teamA.id
                ? "bg-white text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            {teamA.name}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTeamId(
                teamB.id
              );

              setExpandedPlayerId(
                null
              );
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTeamId ===
              teamB.id
                ? "bg-white text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            {teamB.name}
          </button>
        </div>
      </div>

      {/* RESUMEN EQUIPO */}

      <div className="mt-5 flex items-center justify-between rounded-2xl border border-neutral-800 bg-neutral-900 px-5 py-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">
            Equipo seleccionado
          </p>

          <p className="mt-1 text-lg font-bold">
            {activeTeam.name}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-neutral-500">
            Jugadores
          </p>

          <p className="text-xl font-bold">
            {
              sortedPlayers.length
            }
          </p>
        </div>
      </div>

      {/* CARDS */}

      <div className="mt-5 grid gap-4">
        {sortedPlayers.map(
          player => {
            const signals =
              signalsByPlayer.get(
                player.player.id
              );

            if (!signals) {
              return null;
            }

            const shooting =
              signalPrimary(
                findSignal(
                  signals,
                  "shooting_threat"
                )
              );

            const creation =
              signalPrimary(
                findSignal(
                  signals,
                  "creation"
                )
              );

            const progression =
              signalPrimary(
                findSignal(
                  signals,
                  "ball_progression"
                )
              );

            const possession =
              signalPrimary(
                findSignal(
                  signals,
                  "possession_security"
                )
              );

            const duels =
              signalPrimary(
                findSignal(
                  signals,
                  "duel_strength"
                )
              );

            const defensive =
              signalPrimary(
                findSignal(
                  signals,
                  "defensive_activity"
                )
              );

            const expanded =
              expandedPlayerId ===
              player.player.id;

            return (
              <article
                key={
                  player.player.id
                }
                className="rounded-3xl border border-neutral-800 bg-neutral-900 p-5 sm:p-6"
              >
                {/* CABECERA */}

                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <h3 className="text-xl font-bold">
                      {
                        player
                          .player
                          .name
                      }
                    </h3>

                    <p className="mt-1 text-sm text-neutral-400">
                      {positionLabel(
                        player
                          .player
                          .position
                      )}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-neutral-700 bg-neutral-950 px-3 py-1 text-xs text-neutral-300">
                        {
                          player
                            .windows
                            .last20
                            .minutes
                        }{" "}
                        min
                      </span>

                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${sampleQualityClasses(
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
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPlayerId(
                        expanded
                          ? null
                          : player
                              .player
                              .id
                      )
                    }
                    className="w-fit rounded-xl border border-neutral-700 bg-neutral-950 px-4 py-2 text-sm font-semibold text-neutral-300 transition hover:border-neutral-500 hover:text-white"
                  >
                    {expanded
                      ? "Cerrar detalle"
                      : "Ver detalle"}
                  </button>
                </div>

                {/* MÉTRICAS RESUMIDAS */}

                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <SummaryMetric
                    label="Amenaza de tiro"
                    metric={
                      shooting
                        ?.last20 ??
                      null
                    }
                    trend={
                      shooting
                        ?.trend5Vs20 ??
                      null
                    }
                  />

                  <SummaryMetric
                    label="Creación"
                    metric={
                      creation
                        ?.last20 ??
                      null
                    }
                    trend={
                      creation
                        ?.trend5Vs20 ??
                      null
                    }
                  />

                  <SummaryMetric
                    label="Progresión"
                    metric={
                      progression
                        ?.last20 ??
                      null
                    }
                    trend={
                      progression
                        ?.trend5Vs20 ??
                      null
                    }
                  />

                  <SummaryMetric
                    label="Duelos"
                    metric={
                      duels
                        ?.last20 ??
                      null
                    }
                    trend={
                      duels
                        ?.trend5Vs20 ??
                      null
                    }
                    suffix="%"
                  />
                </div>

                {/* RESUMEN TEXTO */}

                <div className="mt-5 rounded-2xl border border-neutral-800 bg-neutral-950/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
                    Resumen reciente
                  </p>

                  <p className="mt-2 text-sm leading-6 text-neutral-300">
                    {playerSummary(
                      signals
                    )}
                  </p>
                </div>

                {/* DETALLE */}

                {expanded && (
                  <div className="mt-6 border-t border-neutral-800 pt-6">
                    <h4 className="font-semibold">
                      Comparación por ventana
                    </h4>

                    <p className="mt-1 text-sm text-neutral-500">
                      Últimos 5, 10 y 20
                      partidos del equipo.
                    </p>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[650px] border-separate border-spacing-y-2 text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase tracking-wider text-neutral-500">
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
                          </tr>
                        </thead>

                        <tbody>
                          <DetailRow
                            label="Amenaza de tiro"
                            signal={
                              shooting
                            }
                          />

                          <DetailRow
                            label="Creación"
                            signal={
                              creation
                            }
                          />

                          <DetailRow
                            label="Progresión"
                            signal={
                              progression
                            }
                          />

                          <DetailRow
                            label="Seguridad en posesión"
                            signal={
                              possession
                            }
                          />

                          <DetailRow
                            label="Duelos"
                            signal={
                              duels
                            }
                            suffix="%"
                          />

                          <DetailRow
                            label="Actividad defensiva"
                            signal={
                              defensive
                            }
                          />
                        </tbody>
                      </table>
                    </div>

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
                )}
              </article>
            );
          }
        )}
      </div>
    </section>
  );
}

// =========================================================
// COMPONENTES PEQUEÑOS
// =========================================================

function SummaryMetric({
  label,
  metric,
  trend,
  suffix = "",
}: {
  label: string;

  metric:
    PlayerMetric | null;

  trend:
    PlayerTrend | null;

  suffix?: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4">
      <p className="text-xs text-neutral-500">
        {label}
      </p>

      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-xl font-bold">
          {formatMetric(
            metric,
            suffix
          )}
        </p>

        <span
          className={`text-lg font-bold ${trendClasses(
            trend
          )}`}
        >
          {trendSymbol(
            trend
          )}
        </span>
      </div>

      <p className="mt-2 text-xs text-neutral-600">
        Cobertura:{" "}
        {metric
          ?.coveragePct ??
          "?"}
        %
      </p>
    </div>
  );
}

function DetailRow({
  label,
  signal,
  suffix = "",
}: {
  label: string;

  signal:
    ReturnType<
      typeof signalPrimary
    >;

  suffix?: string;
}) {
  return (
    <tr className="bg-neutral-950">
      <td className="rounded-l-xl px-4 py-3 font-medium text-neutral-300">
        {label}
      </td>

      <td className="px-4 py-3">
        {signal
          ? formatMetric(
              signal.last5,
              suffix
            )
          : "N/D"}
      </td>

      <td className="px-4 py-3">
        {signal
          ? formatMetric(
              signal.last10,
              suffix
            )
          : "N/D"}
      </td>

      <td className="px-4 py-3 font-semibold">
        {signal
          ? formatMetric(
              signal.last20,
              suffix
            )
          : "N/D"}
      </td>

      <td className="rounded-r-xl px-4 py-3">
        <span
          className={
            signal
              ? trendClasses(
                  signal
                    .trend5Vs20
                )
              : "text-neutral-500"
          }
        >
          {signal
            ? `${trendSymbol(
                signal
                  .trend5Vs20
              )} ${
                signal
                  .trend5Vs20
                  .direction ===
                "unavailable"
                  ? ""
                  : signal
                      .trend5Vs20
                      .direction
              }`
            : "—"}
        </span>
      </td>
    </tr>
  );
}

function WindowCard({
  label,
  minutes,
  appearances,
}: {
  label: string;

  minutes: number;

  appearances: number;
}) {
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4">
      <p className="text-xs text-neutral-500">
        {label}
      </p>

      <p className="mt-2 text-lg font-bold">
        {minutes} min
      </p>

      <p className="mt-1 text-xs text-neutral-500">
        {appearances} apariciones
      </p>
    </div>
  );
}