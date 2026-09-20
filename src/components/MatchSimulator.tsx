import type {
  MatchSimulationV12,
} from "@/lib/simulation/match-simulator-v1-2";

// =========================================================
// FORMATO
// =========================================================

function format(
  value: number,
  digits = 1
) {
  return Number(
    value.toFixed(
      digits
    )
  ).toString();
}

function formatNullable(
  value:
    number | null,
  digits = 2
) {
  if (
    value === null
  ) {
    return "N/D";
  }

  return format(
    value,
    digits
  );
}

// =========================================================
// ROL TÁCTICO
// =========================================================

function roleLabel(
  role: string
) {
  const labels:
    Record<
      string,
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
    };

  return (
    labels[
      role
    ] ??
    role
  );
}

// =========================================================
// PROBABILITY BAR
// =========================================================

function ProbabilityBar({
  label,
  value,
  sublabel,
}: {
  label:
    string;

  value:
    number;

  sublabel:
    string;
}) {
  return (
    <div>

      <div className="mb-2 flex items-end justify-between gap-4">

        <div>

          <p className="font-bold text-slate-900">
            {label}
          </p>

          <p className="text-xs text-slate-500">
            {sublabel}
          </p>

        </div>

        <p className="text-xl font-black text-slate-950">
          {format(
            value
          )}
          %
        </p>

      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">

        <div
          className="h-full rounded-full bg-blue-700"
          style={{
            width: `${Math.min(
              100,
              Math.max(
                0,
                value
              )
            )}%`,
          }}
        />

      </div>

    </div>
  );
}

// =========================================================
// AVERAGE CARD
// =========================================================

function AverageCard({
  label,
  homeName,
  awayName,
  home,
  away,
  total,
}: {
  label:
    string;

  homeName:
    string;

  awayName:
    string;

  home:
    number | null;

  away:
    number | null;

  total:
    number | null;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">

      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">

        <div className="rounded-xl bg-white p-4">

          <p className="text-xs font-semibold text-slate-500">
            {homeName}
          </p>

          <p className="mt-1 text-3xl font-black text-slate-950">
            {formatNullable(
              home
            )}
          </p>

        </div>

        <div className="rounded-xl bg-white p-4">

          <p className="text-xs font-semibold text-slate-500">
            {awayName}
          </p>

          <p className="mt-1 text-3xl font-black text-slate-950">
            {formatNullable(
              away
            )}
          </p>

        </div>

      </div>

      <div className="mt-3 rounded-xl bg-white p-4">

        <p className="text-xs font-semibold text-slate-500">
          Total medio
        </p>

        <p className="mt-1 text-2xl font-black text-slate-950">
          {formatNullable(
            total
          )}
        </p>

      </div>

    </div>
  );
}

// =========================================================
// DISTRIBUTION
// =========================================================

function Distribution({
  title,
  rows,
}: {
  title:
    string;

  rows:
    | {
        label:
          string;

        probabilityPct:
          number;
      }[]
    | null;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 p-5">

      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Distribución
      </p>

      <h4 className="mt-1 text-lg font-black text-slate-900">
        {title}
      </h4>

      {!rows ? (

        <p className="mt-5 text-sm text-slate-500">
          No hay suficiente cobertura para generar esta distribución.
        </p>

      ) : (

        <div className="mt-5 space-y-4">

          {rows.map(
            row => (
              <div
                key={
                  row.label
                }
                className="grid grid-cols-[55px_1fr_60px] items-center gap-3"
              >

                <p className="text-sm font-black text-slate-800">
                  {
                    row.label
                  }
                </p>

                <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                  <div
                    className="h-full rounded-full bg-blue-700"
                    style={{
                      width: `${Math.min(
                        100,
                        row.probabilityPct
                      )}%`,
                    }}
                  />

                </div>

                <p className="text-right text-sm font-bold text-slate-700">
                  {
                    row.probabilityPct
                  }
                  %
                </p>

              </div>
            )
          )}

        </div>

      )}

    </div>
  );
}

// =========================================================
// EVENTO DE CRONOLOGÍA
// =========================================================

function TimelineEvent({
  event,
}: {
  event:
    MatchSimulationV12[
      "examples"
    ][number][
      "events"
    ][number];
}) {
  const isGoal =
    event.type ===
    "goal";

  return (
    <div
      className={`rounded-xl border p-3 ${
        isGoal
          ? "border-blue-200 bg-blue-50"
          : "border-amber-200 bg-amber-50"
      }`}
    >

      <div className="flex items-start gap-3">

        {/* MINUTO */}

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
            isGoal
              ? "bg-blue-700 text-white"
              : "bg-amber-400 text-amber-950"
          }`}
        >
          {event.minute}&apos;
        </div>

        {/* INFO */}

        <div className="min-w-0 flex-1">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <div>

              <p
                className={`text-xs font-black uppercase tracking-wider ${
                  isGoal
                    ? "text-blue-700"
                    : "text-amber-700"
                }`}
              >
                {isGoal
                  ? "⚽ Gol"
                  : "🟨 Tarjeta amarilla"}
              </p>

              <p className="mt-1 font-black text-slate-950">
                {
                  event
                    .player
                    .name
                }
              </p>

            </div>

            {isGoal &&
            event.scoreAfter ? (

              <span className="rounded-lg bg-slate-950 px-3 py-1.5 text-sm font-black text-white">
                {
                  event
                    .scoreAfter
                    .home
                }
                {" - "}
                {
                  event
                    .scoreAfter
                    .away
                }
              </span>

            ) : null}

          </div>

          <p className="mt-1 text-xs text-slate-500">
            {
              event
                .teamName
            }
            {" · "}
            {roleLabel(
              event
                .player
                .role
            )}
          </p>

          {isGoal &&
          event.assist ? (

            <p className="mt-2 text-xs text-slate-600">

              Asistencia:{" "}

              <span className="font-bold text-slate-800">
                {
                  event
                    .assist
                    .name
                }
              </span>

              {" · "}

              {roleLabel(
                event
                  .assist
                  .role
              )}

            </p>

          ) : null}

        </div>

      </div>

    </div>
  );
}

// =========================================================
// TIMELINE
// =========================================================

function SimulationTimeline({
  events,
}: {
  events:
    MatchSimulationV12[
      "examples"
    ][number][
      "events"
    ];
}) {
  if (
    events.length ===
    0
  ) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">

        <p className="text-sm font-semibold text-slate-600">
          Sin goles ni amarillas simuladas.
        </p>

      </div>
    );
  }

  return (
    <div className="space-y-2">

      {events.map(
        event => (
          <TimelineEvent
            key={
              event.id
            }
            event={
              event
            }
          />
        )
      )}

    </div>
  );
}

// =========================================================
// MATCH SIMULATOR
// =========================================================

export function MatchSimulator({
  simulation,
}: {
  simulation:
    MatchSimulationV12;
}) {
  const {
    match,
    outcomes,
    expectedGoals,
    expectedCorners,
    expectedYellowCards,
    mostCommonScorelines,
    goalDistribution,
    cornerDistribution,
    yellowCardDistribution,
    examples,
    parameters,
    iterations,
    version,
    baseVersion,
    eventModel,
  } = simulation;

  const cornerRows =
    cornerDistribution?.map(
      row => ({
        label:
          row.corners,

        probabilityPct:
          row.probabilityPct,
      })
    ) ??
    null;

  const yellowRows =
    yellowCardDistribution?.map(
      row => ({
        label:
          row.cards,

        probabilityPct:
          row.probabilityPct,
      })
    ) ??
    null;

  return (
    <section className="mb-12 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

      {/* ===================================================
          HEADER
      =================================================== */}

      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">

        <div>

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Simulación estadística
          </p>

          <h3 className="mt-2 text-2xl font-black text-slate-950">
            {iterations.toLocaleString(
              "es-CL"
            )}{" "}
            partidos simulados
          </h3>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            Monte Carlo basado en rendimiento reciente,
            contexto local/visitante, goles, córners y
            tarjetas amarillas. La versión 1.2 añade
            jugadores y eventos individuales a las
            simulaciones de ejemplo.
          </p>

        </div>

        <div className="flex flex-col gap-2 md:items-end">

          <div className="rounded-2xl bg-slate-950 px-5 py-3 text-white">

            <p className="text-xs uppercase tracking-wider text-slate-400">
              Partido
            </p>

            <p className="mt-1 font-black">
              {
                match
                  .home
                  .nombre
              }
              {" vs "}
              {
                match
                  .away
                  .nombre
              }
            </p>

          </div>

          <span className="text-xs font-semibold text-slate-400">
            {version}
          </span>

        </div>

      </div>

      {/* ===================================================
          INFO V1.2
      =================================================== */}

      <div className="mt-6 grid gap-3 md:grid-cols-3">

        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">

          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Base estadística
          </p>

          <p className="mt-2 font-black text-slate-950">
            {baseVersion}
          </p>

          <p className="mt-1 text-xs leading-5 text-slate-500">
            El marcador Monte Carlo se conserva sin cambios.
          </p>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {
              eventModel
                .home
                .name
            }
          </p>

          <p className="mt-2 text-2xl font-black text-slate-950">
            {
              eventModel
                .home
                .players
            }
          </p>

          <p className="mt-1 text-xs text-slate-500">
            jugadores disponibles para eventos
          </p>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {
              eventModel
                .away
                .name
            }
          </p>

          <p className="mt-2 text-2xl font-black text-slate-950">
            {
              eventModel
                .away
                .players
            }
          </p>

          <p className="mt-1 text-xs text-slate-500">
            jugadores disponibles para eventos
          </p>

        </div>

      </div>

      {/* ===================================================
          RESULTADOS
      =================================================== */}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">

        <div className="rounded-2xl border border-slate-200 p-5">

          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Distribución de resultados
          </p>

          <h4 className="mt-1 text-lg font-black text-slate-900">
            Escenarios simulados
          </h4>

          <div className="mt-6 space-y-6">

            <ProbabilityBar
              label={`Victoria ${match.home.nombre}`}
              value={
                outcomes
                  .homeWin
                  .probabilityPct
              }
              sublabel={`${outcomes.homeWin.count.toLocaleString(
                "es-CL"
              )} simulaciones`}
            />

            <ProbabilityBar
              label="Empate"
              value={
                outcomes
                  .draw
                  .probabilityPct
              }
              sublabel={`${outcomes.draw.count.toLocaleString(
                "es-CL"
              )} simulaciones`}
            />

            <ProbabilityBar
              label={`Victoria ${match.away.nombre}`}
              value={
                outcomes
                  .awayWin
                  .probabilityPct
              }
              sublabel={`${outcomes.awayWin.count.toLocaleString(
                "es-CL"
              )} simulaciones`}
            />

          </div>

        </div>

        <AverageCard
          label="Media de goles simulada"
          homeName={
            match
              .home
              .nombre
          }
          awayName={
            match
              .away
              .nombre
          }
          home={
            expectedGoals
              .home
          }
          away={
            expectedGoals
              .away
          }
          total={
            expectedGoals
              .total
          }
        />

      </div>

      {/* ===================================================
          CÓRNERS + AMARILLAS
      =================================================== */}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">

        <AverageCard
          label="Media de córners simulada"
          homeName={
            match
              .home
              .nombre
          }
          awayName={
            match
              .away
              .nombre
          }
          home={
            expectedCorners
              .home
          }
          away={
            expectedCorners
              .away
          }
          total={
            expectedCorners
              .total
          }
        />

        <AverageCard
          label="Media de amarillas simulada"
          homeName={
            match
              .home
              .nombre
          }
          awayName={
            match
              .away
              .nombre
          }
          home={
            expectedYellowCards
              .home
          }
          away={
            expectedYellowCards
              .away
          }
          total={
            expectedYellowCards
              .total
          }
        />

      </div>

      {/* ===================================================
          PARÁMETROS
      =================================================== */}

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">

        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Parámetros del modelo
        </p>

        <div className="mt-4 grid gap-5 md:grid-cols-3">

          {/* GOLES */}

          <div>

            <p className="text-sm font-black text-slate-900">
              Goles λ
            </p>

            <div className="mt-2 flex flex-wrap gap-2">

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .home
                    .nombre
                }
                :{" "}
                {
                  parameters
                    .homeGoalLambda
                }
              </span>

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .away
                    .nombre
                }
                :{" "}
                {
                  parameters
                    .awayGoalLambda
                }
              </span>

            </div>

          </div>

          {/* CÓRNERS */}

          <div>

            <p className="text-sm font-black text-slate-900">
              Córners λ
            </p>

            <div className="mt-2 flex flex-wrap gap-2">

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .home
                    .nombre
                }
                :{" "}
                {formatNullable(
                  parameters
                    .homeCornerLambda,
                  3
                )}
              </span>

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .away
                    .nombre
                }
                :{" "}
                {formatNullable(
                  parameters
                    .awayCornerLambda,
                  3
                )}
              </span>

            </div>

          </div>

          {/* AMARILLAS */}

          <div>

            <p className="text-sm font-black text-slate-900">
              Amarillas λ
            </p>

            <div className="mt-2 flex flex-wrap gap-2">

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .home
                    .nombre
                }
                :{" "}
                {formatNullable(
                  parameters
                    .homeYellowCardLambda,
                  3
                )}
              </span>

              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                {
                  match
                    .away
                    .nombre
                }
                :{" "}
                {formatNullable(
                  parameters
                    .awayYellowCardLambda,
                  3
                )}
              </span>

            </div>

          </div>

        </div>

      </div>

      {/* ===================================================
          MARCADORES
      =================================================== */}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">

        <div className="rounded-2xl border border-slate-200 p-5">

          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Marcadores
          </p>

          <h4 className="mt-1 text-lg font-black text-slate-900">
            Resultados más repetidos
          </h4>

          <div className="mt-5 space-y-3">

            {mostCommonScorelines.map(
              (
                score,
                index
              ) => {
                const [
                  homeGoals,
                  awayGoals,
                ] =
                  score.score.split(
                    "-"
                  );

                return (
                  <div
                    key={
                      score.score
                    }
                    className="flex items-center gap-4"
                  >

                    <div className="w-7 text-sm font-black text-slate-400">
                      {index + 1}
                    </div>

                    <div className="flex-1">

                      <div className="flex items-center justify-between gap-3">

                        <p className="font-black text-slate-900">
                          {
                            match
                              .home
                              .nombre
                          }{" "}
                          {
                            homeGoals
                          }
                          {" - "}
                          {
                            awayGoals
                          }{" "}
                          {
                            match
                              .away
                              .nombre
                          }
                        </p>

                        <p className="text-sm font-bold text-blue-700">
                          {
                            score
                              .probabilityPct
                          }
                          %
                        </p>

                      </div>

                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">

                        <div
                          className="h-full rounded-full bg-slate-900"
                          style={{
                            width: `${Math.min(
                              100,
                              score.probabilityPct *
                                4
                            )}%`,
                          }}
                        />

                      </div>

                    </div>

                  </div>
                );
              }
            )}

          </div>

        </div>

        <Distribution
          title="Goles totales"
          rows={
            goalDistribution.map(
              row => ({
                label:
                  row.goals,

                probabilityPct:
                  row
                    .probabilityPct,
              })
            )
          }
        />

      </div>

      {/* ===================================================
          DISTRIBUCIONES
      =================================================== */}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">

        <Distribution
          title="Córners totales"
          rows={
            cornerRows
          }
        />

        <Distribution
          title="Amarillas totales"
          rows={
            yellowRows
          }
        />

      </div>

      {/* ===================================================
          SIMULACIONES CON JUGADORES
      =================================================== */}

      <div className="mt-8 rounded-3xl border border-blue-100 bg-blue-50/30 p-5 md:p-6">

        <p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700">
          Simulador por jugador · V1.2
        </p>

        <h4 className="mt-2 text-xl font-black text-slate-950">
          10 cronologías simuladas
        </h4>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Cada cronología conserva exactamente el marcador y
          las amarillas de su simulación Monte Carlo. Después
          el motor asigna los eventos a jugadores usando sus
          estadísticas recientes, actividad y rol táctico.
        </p>

        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">

          <p className="text-xs leading-5 text-amber-900">
            Los minutos todavía son ilustrativos y se
            distribuyen entre el 1&apos; y el 90&apos;. No
            representan una predicción de que un evento vaya
            a ocurrir exactamente en ese minuto.
          </p>

        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">

          {examples.map(
            example => (
              <article
                key={
                  example.simulation
                }
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >

                {/* CABECERA */}

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                  <div>

                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Simulación #
                      {
                        example
                          .simulation
                      }
                    </p>

                    <p className="mt-2 text-sm font-bold text-slate-600">
                      {
                        match
                          .home
                          .nombre
                      }
                      {" vs "}
                      {
                        match
                          .away
                          .nombre
                      }
                    </p>

                  </div>

                  <div className="rounded-xl bg-slate-950 px-5 py-3 text-center text-white">

                    <p className="text-2xl font-black">
                      {
                        example
                          .homeGoals
                      }
                      {" - "}
                      {
                        example
                          .awayGoals
                      }
                    </p>

                  </div>

                </div>

                {/* RESUMEN */}

                <div className="mt-4 grid grid-cols-2 gap-3">

                  <div className="rounded-xl bg-slate-50 p-3">

                    <p className="text-xs text-slate-500">
                      Córners
                    </p>

                    <p className="mt-1 font-black text-slate-900">
                      {
                        example
                          .homeCorners ??
                        "N/D"
                      }
                      {" - "}
                      {
                        example
                          .awayCorners ??
                        "N/D"
                      }
                    </p>

                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">

                    <p className="text-xs text-slate-500">
                      Amarillas
                    </p>

                    <p className="mt-1 font-black text-slate-900">
                      {
                        example
                          .homeYellowCards ??
                        "N/D"
                      }
                      {" - "}
                      {
                        example
                          .awayYellowCards ??
                        "N/D"
                      }
                    </p>

                  </div>

                </div>

                {/* TIMELINE */}

                <div className="mt-5 border-t border-slate-200 pt-5">

                  <div className="mb-3 flex items-center justify-between gap-3">

                    <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                      Cronología
                    </p>

                    <span className="text-xs font-semibold text-slate-400">
                      {
                        example
                          .events
                          .length
                      }{" "}
                      eventos
                    </span>

                  </div>

                  <SimulationTimeline
                    events={
                      example.events
                    }
                  />

                </div>

              </article>
            )
          )}

        </div>

      </div>

      {/* ===================================================
          METODOLOGÍA
      =================================================== */}

      <div className="mt-5 rounded-xl bg-slate-50 p-4">

        <p className="text-xs leading-5 text-slate-500">

          Modelo{" "}

          <span className="font-bold text-slate-700">
            {version}
          </span>

          . La distribución de marcador procede del modelo{" "}

          <span className="font-bold text-slate-700">
            {baseVersion}
          </span>

          . La V1.2 no modifica esos resultados: distribuye
          los goles y amarillas de cada ejemplo entre jugadores
          elegibles según sus estadísticas individuales,
          actividad reciente y rol táctico. Las simulaciones
          son escenarios estadísticos y no garantizan lo que
          ocurrirá en el partido real.

        </p>

      </div>

    </section>
  );
}