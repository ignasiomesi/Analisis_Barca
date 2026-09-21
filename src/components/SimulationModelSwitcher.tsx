"use client";

import {
  useState,
} from "react";

import {
  MatchSimulator,
} from "@/components/MatchSimulator";

import type {
  MatchSimulationV12,
} from "@/lib/simulation/match-simulator-v1-2";

import type {
  DixonColesSimulation,
} from "@/lib/simulation/dixon-coles-simulator";

import type {
  RecencyPoissonSimulation,
} from "@/lib/simulation/recency-poisson-simulator";

import type {
  BootstrapSimulation,
} from "@/lib/simulation/bootstrap-simulator";

// =========================================================
// TIPOS
// =========================================================

export type SimulationSet = {
  v12:
    MatchSimulationV12;

  dixonColes:
    DixonColesSimulation;

  recencyPoisson:
    RecencyPoissonSimulation;

  bootstrap:
    BootstrapSimulation;
};

type SimulationTab =
  | "v12"
  | "dixonColes"
  | "recencyPoisson"
  | "bootstrap"
  | "compare";

type AlternativeSimulation =
  | DixonColesSimulation
  | RecencyPoissonSimulation
  | BootstrapSimulation;

// =========================================================
// FORMATO
// =========================================================

function format(
  value:
    number,
  digits =
    1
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
  digits =
    2
) {
  if (
    value ===
    null
  ) {
    return "N/D";
  }

  return format(
    value,
    digits
  );
}

// =========================================================
// CONFIGURACIÓN DE MODELOS
// =========================================================

const tabs: {
  id:
    SimulationTab;

  label:
    string;

  shortLabel:
    string;
}[] = [
  {
    id:
      "v12",

    label:
      "Simulation V1.2",

    shortLabel:
      "V1.2",
  },

  {
    id:
      "dixonColes",

    label:
      "Dixon-Coles",

    shortLabel:
      "Dixon-Coles",
  },

  {
    id:
      "recencyPoisson",

    label:
      "Poisson reciente",

    shortLabel:
      "Poisson reciente",
  },

  {
    id:
      "bootstrap",

    label:
      "Bootstrap",

    shortLabel:
      "Bootstrap",
  },

  {
    id:
      "compare",

    label:
      "Comparar",

    shortLabel:
      "Comparar",
  },
];

// =========================================================
// DESCRIPCIÓN DE MODELO
// =========================================================

function modelTitle(
  tab:
    Exclude<
      SimulationTab,
      "v12" |
      "compare"
    >
) {
  switch (
    tab
  ) {
    case "dixonColes":
      return "Dixon-Coles";

    case "recencyPoisson":
      return "Poisson con forma reciente";

    case "bootstrap":
      return "Bootstrap histórico";
  }
}

function modelDescription(
  tab:
    Exclude<
      SimulationTab,
      "v12" |
      "compare"
    >
) {
  switch (
    tab
  ) {
    case "dixonColes":
      return "Mantiene los mismos parámetros ofensivos y defensivos del modelo base, pero incorpora una corrección específica para resultados de baja anotación como 0-0, 1-0, 0-1 y 1-1.";

    case "recencyPoisson":
      return "Mantiene Poisson independiente, pero aumenta deliberadamente el peso de los últimos 5 y 10 partidos para responder con mayor sensibilidad a la forma reciente.";

    case "bootstrap":
      return "Remuestrea con reemplazo partidos históricos reales de ambos equipos. No utiliza una distribución Poisson para generar los goles.";
  }
}

// =========================================================
// BARRA DE PROBABILIDAD
// =========================================================

function ProbabilityBar({
  label,
  value,
  count,
}: {
  label:
    string;

  value:
    number;

  count:
    number;
}) {
  return (
    <div>

      <div className="mb-2 flex items-end justify-between gap-4">

        <div>

          <p className="font-bold text-slate-900">
            {label}
          </p>

          <p className="text-xs text-slate-500">
            {count.toLocaleString(
              "es-CL"
            )}{" "}
            simulaciones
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
            width:
              `${Math.min(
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
// MEDIA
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
// DISTRIBUCIÓN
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
                      width:
                        `${Math.min(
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
// PARÁMETROS ESPECÍFICOS
// =========================================================

function ModelParameters({
  simulation,
}: {
  simulation:
    AlternativeSimulation;
}) {
  const parameters =
    simulation.parameters;

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">

      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Parámetros del modelo
      </p>

      <div className="mt-4 flex flex-wrap gap-2">

        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">

          Goles local:{" "}

          {formatNullable(
            parameters
              .homeGoalLambda,
            3
          )}

        </span>

        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">

          Goles visita:{" "}

          {formatNullable(
            parameters
              .awayGoalLambda,
            3
          )}

        </span>

        {"dixonColesRho" in
        parameters ? (

          <span className="rounded-full bg-indigo-100 px-3 py-1.5 text-xs font-semibold text-indigo-800">

            ρ Dixon-Coles:{" "}

            {
              parameters
                .dixonColesRho
            }

          </span>

        ) : null}

        {"recencyWeights" in
        parameters ? (
          <>

            <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-semibold text-blue-800">

              Últimos 5:{" "}

              {
                parameters
                  .recencyWeights
                  .overall5 *
                100
              }

              %

            </span>

            <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-semibold text-blue-800">

              Últimos 10:{" "}

              {
                parameters
                  .recencyWeights
                  .overall10 *
                100
              }

              %

            </span>

            <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-semibold text-blue-800">

              Últimos 20:{" "}

              {
                parameters
                  .recencyWeights
                  .overall20 *
                100
              }

              %

            </span>

          </>
        ) : null}

        {"bootstrap" in
        parameters ? (
          <>

            <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">

              Local:{" "}

              {
                parameters
                  .bootstrap
                  .homeSampleSize
              }{" "}
              partidos

            </span>

            <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">

              Visitante:{" "}

              {
                parameters
                  .bootstrap
                  .awaySampleSize
              }{" "}
              partidos

            </span>

            <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              Sin Poisson
            </span>

          </>
        ) : null}

      </div>

    </div>
  );
}

// =========================================================
// MODELO INDIVIDUAL
// =========================================================

function AlternativeModelPanel({
  simulation,
  type,
}: {
  simulation:
    AlternativeSimulation;

  type:
    Exclude<
      SimulationTab,
      "v12" |
      "compare"
    >;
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
    iterations,
    version,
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
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

      {/* HEADER */}

      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">

        <div>

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Modelo estadístico
          </p>

          <h3 className="mt-2 text-2xl font-black text-slate-950">
            {modelTitle(
              type
            )}
          </h3>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            {modelDescription(
              type
            )}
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

      {/* ITERACIONES */}

      <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4">

        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
          Simulaciones ejecutadas
        </p>

        <p className="mt-2 text-3xl font-black text-slate-950">

          {iterations.toLocaleString(
            "es-CL"
          )}

        </p>

      </div>

      {/* RESULTADOS */}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">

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
              count={
                outcomes
                  .homeWin
                  .count
              }
            />

            <ProbabilityBar
              label="Empate"
              value={
                outcomes
                  .draw
                  .probabilityPct
              }
              count={
                outcomes
                  .draw
                  .count
              }
            />

            <ProbabilityBar
              label={`Victoria ${match.away.nombre}`}
              value={
                outcomes
                  .awayWin
                  .probabilityPct
              }
              count={
                outcomes
                  .awayWin
                  .count
              }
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

      {/* CORNERS / TARJETAS */}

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

      <ModelParameters
        simulation={
          simulation
        }
      />

      {/* MARCADORES */}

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
              ) => (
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
                        }

                        {" "}

                        {
                          score.score
                        }

                        {" "}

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
                          width:
                            `${Math.min(
                              100,
                              score.probabilityPct *
                                4
                            )}%`,
                        }}
                      />

                    </div>

                  </div>

                </div>
              )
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

      {/* DISTRIBUCIONES */}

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

      {/* METODOLOGÍA */}

      <div className="mt-6 rounded-xl bg-slate-50 p-4">

        <p className="text-xs leading-5 text-slate-500">

          Modelo{" "}

          <span className="font-bold text-slate-700">
            {version}
          </span>

          . Esta salida representa escenarios estadísticos
          construidos a partir del historial disponible.
          Los resultados permiten comparar el comportamiento
          de distintas metodologías sobre el mismo encuentro.

        </p>

      </div>

    </section>
  );
}

// =========================================================
// FILA DE COMPARACIÓN
// =========================================================

function ComparisonRow({
  name,
  simulation,
}: {
  name:
    string;

  simulation:
    MatchSimulationV12 |
    AlternativeSimulation;
}) {
  const topScore =
    simulation
      .mostCommonScorelines[0];

  return (
    <tr className="border-t border-slate-200">

      <td className="px-4 py-4">

        <p className="font-black text-slate-900">
          {name}
        </p>

        <p className="mt-1 text-xs text-slate-400">
          {
            simulation
              .version
          }
        </p>

      </td>

      <td className="px-4 py-4 text-center font-bold text-slate-700">

        {
          simulation
            .outcomes
            .homeWin
            .probabilityPct
        }

        %

      </td>

      <td className="px-4 py-4 text-center font-bold text-slate-700">

        {
          simulation
            .outcomes
            .draw
            .probabilityPct
        }

        %

      </td>

      <td className="px-4 py-4 text-center font-bold text-slate-700">

        {
          simulation
            .outcomes
            .awayWin
            .probabilityPct
        }

        %

      </td>

      <td className="px-4 py-4 text-center font-black text-slate-900">

        {
          topScore
            ?.score ??
          "N/D"
        }

      </td>

      <td className="px-4 py-4 text-center font-bold text-slate-700">

        {
          topScore
            ? `${topScore.probabilityPct}%`
            : "N/D"
        }

      </td>

      <td className="px-4 py-4 text-center font-bold text-slate-700">

        {
          simulation
            .expectedGoals
            .home
        }

        {" - "}

        {
          simulation
            .expectedGoals
            .away
        }

      </td>

    </tr>
  );
}

// =========================================================
// COMPARADOR
// =========================================================

function ComparisonPanel({
  simulations,
}: {
  simulations:
    SimulationSet;
}) {
  const match =
    simulations
      .v12
      .match;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

      <div>

        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
          Comparación de modelos
        </p>

        <h3 className="mt-2 text-2xl font-black text-slate-950">
          Los cuatro modelos sobre el mismo partido
        </h3>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">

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

          . Esta vista permite observar cómo cambian las
          probabilidades y distribuciones cuando modificamos
          la metodología estadística.

        </p>

      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">

        <table className="min-w-[900px] w-full bg-white text-sm">

          <thead className="bg-slate-50">

            <tr>

              <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-wider text-slate-500">
                Modelo
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Local
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Empate
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Visita
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Marcador más frecuente
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Prob.
              </th>

              <th className="px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-slate-500">
                Media goles
              </th>

            </tr>

          </thead>

          <tbody>

            <ComparisonRow
              name="Simulation V1.2"
              simulation={
                simulations
                  .v12
              }
            />

            <ComparisonRow
              name="Dixon-Coles"
              simulation={
                simulations
                  .dixonColes
              }
            />

            <ComparisonRow
              name="Poisson reciente"
              simulation={
                simulations
                  .recencyPoisson
              }
            />

            <ComparisonRow
              name="Bootstrap histórico"
              simulation={
                simulations
                  .bootstrap
              }
            />

          </tbody>

        </table>

      </div>

      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">

        <p className="text-xs leading-5 text-amber-900">
          Esta tabla todavía compara las salidas del próximo
          partido. El desempeño histórico de cada modelo se
          añadirá posteriormente mediante backtesting con
          predicciones almacenadas antes de cada encuentro.
        </p>

      </div>

    </section>
  );
}

// =========================================================
// SWITCHER
// =========================================================

export function SimulationModelSwitcher({
  simulations,
}: {
  simulations:
    SimulationSet;
}) {
  const [
    activeTab,
    setActiveTab,
  ] =
    useState<SimulationTab>(
      "v12"
    );

  return (
    <div className="mb-12">

      {/* ===================================================
          SELECTOR
      =================================================== */}

      <div className="mb-5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">

        <div className="flex min-w-max gap-2">

          {tabs.map(
            tab => {
              const active =
                activeTab ===
                tab.id;

              return (
                <button
                  key={
                    tab.id
                  }
                  type="button"
                  onClick={() =>
                    setActiveTab(
                      tab.id
                    )
                  }
                  className={`rounded-xl px-4 py-3 text-sm font-black transition ${
                    active
                      ? "bg-blue-700 text-white shadow-sm"
                      : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  }`}
                >
                  {
                    tab.label
                  }
                </button>
              );
            }
          )}

        </div>

      </div>

      {/* ===================================================
          CONTENIDO
      =================================================== */}

      {activeTab ===
      "v12" ? (

        <MatchSimulator
          simulation={
            simulations
              .v12
          }
        />

      ) : null}

      {activeTab ===
      "dixonColes" ? (

        <AlternativeModelPanel
          type="dixonColes"
          simulation={
            simulations
              .dixonColes
          }
        />

      ) : null}

      {activeTab ===
      "recencyPoisson" ? (

        <AlternativeModelPanel
          type="recencyPoisson"
          simulation={
            simulations
              .recencyPoisson
          }
        />

      ) : null}

      {activeTab ===
      "bootstrap" ? (

        <AlternativeModelPanel
          type="bootstrap"
          simulation={
            simulations
              .bootstrap
          }
        />

      ) : null}

      {activeTab ===
      "compare" ? (

        <ComparisonPanel
          simulations={
            simulations
          }
        />

      ) : null}

    </div>
  );
}