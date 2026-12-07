import Link from "next/link";

import {
  getPostmatchValidationHref,
} from "@/lib/postmatch-links";

import type {
  getStatisticalAnalysis,
} from "@/lib/statistical-engine";

import {
  MatchComparison,
} from "@/components/MatchComparison";

import {
  TrendsCharts,
} from "@/components/TrendsCharts";

import {
  SimulationModelSwitcher,
} from "@/components/SimulationModelSwitcher";

import {
  ModelPerformanceSummary,
} from "@/components/ModelPerformanceSummary";

import type {
  HistoricalModelPerformance,
} from "@/types/model-performance";

import {
  LastMatchProtagonists,
} from "@/components/LastMatchProtagonists";

import {
  getLiveTacticalAnalysis,
} from "@/lib/tactics/live-matchup-analysis";

import {
  loadOptionalTacticalAnalysis,
} from "@/lib/tactics/safe-tactical-analysis";

import {
  simulateMatchV12,
} from "@/lib/simulation/match-simulator-v1-2";

import {
  simulateMatchDixonColes,
} from "@/lib/simulation/dixon-coles-simulator";

import {
  simulateMatchRecencyPoisson,
} from "@/lib/simulation/recency-poisson-simulator";

import {
  simulateMatchBootstrap,
} from "@/lib/simulation/bootstrap-simulator";

// =========================================================
// TIPOS
// =========================================================

type Analysis = Awaited<
  ReturnType<
    typeof getStatisticalAnalysis
  >
>;

type WindowSummary =
  Analysis[
    "barcelona"
  ][
    "overall"
  ][
    "windows"
  ][5];

type TeamAnalysis =
  Analysis[
    "barcelona"
  ];

// =========================================================
// FORMATO
// =========================================================

function formatNumber(
  value:
    number | null,
  digits = 2
) {
  if (
    value === null
  ) {
    return "N/D";
  }

  return Number(
    value.toFixed(
      digits
    )
  ).toString();
}

function qualityLabel(
  quality:
    string
) {
  switch (
    quality
  ) {
    case "strong":
      return "Muestra fuerte";

    case "moderate":
      return "Muestra moderada";

    case "low":
      return "Muestra baja";

    case "very_low":
      return "Muestra muy baja";

    default:
      return "Sin muestra";
  }
}

function qualityClasses(
  quality:
    string
) {
  switch (
    quality
  ) {
    case "strong":
      return "bg-emerald-100 text-emerald-800";

    case "moderate":
      return "bg-blue-100 text-blue-800";

    case "low":
      return "bg-amber-100 text-amber-800";

    case "very_low":
      return "bg-orange-100 text-orange-800";

    default:
      return "bg-stone-100 text-stone-600";
  }
}

// =========================================================
// METRIC CARD
// =========================================================

function MetricCard({
  label,
  value,
  suffix = "",
  digits = 2,
}: {
  label:
    string;

  value:
    number | null;

  suffix?:
    string;

  digits?:
    number;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">

      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-2xl font-bold text-slate-900">

        {formatNumber(
          value,
          digits
        )}

        {value !== null
          ? suffix
          : ""}

      </p>

    </div>
  );
}

// =========================================================
// WINDOW CARD
// =========================================================

function WindowCard({
  title,
  summary,
}: {
  title:
    string;

  summary:
    WindowSummary;
}) {
  const m =
    summary.metrics;

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

        <div>

          <h4 className="text-lg font-bold text-slate-900">
            {title}
          </h4>

          <p className="mt-1 text-sm text-slate-500">
            {summary.sampleSize} partidos utilizados
          </p>

        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${qualityClasses(
            summary.sampleQuality
          )}`}
        >
          {qualityLabel(
            summary.sampleQuality
          )}
        </span>

      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">

        <MetricCard
          label="Partidos"
          value={
            m.played.value
          }
          digits={0}
        />

        <MetricCard
          label="Victorias"
          value={
            m.wins.value
          }
          digits={0}
        />

        <MetricCard
          label="Empates"
          value={
            m.draws.value
          }
          digits={0}
        />

        <MetricCard
          label="Derrotas"
          value={
            m.losses.value
          }
          digits={0}
        />

        <MetricCard
          label="Goles a favor"
          value={
            m.goalsForAverage
              .value
          }
        />

        <MetricCard
          label="Goles en contra"
          value={
            m.goalsAgainstAverage
              .value
          }
        />

        <MetricCard
          label="Tiros"
          value={
            m.shotsAverage
              .value
          }
        />

        <MetricCard
          label="Tiros al arco"
          value={
            m.shotsOnTargetAverage
              .value
          }
        />

        <MetricCard
          label="Córners"
          value={
            m.cornersAverage
              .value
          }
        />

        <MetricCard
          label="Faltas"
          value={
            m.foulsAverage
              .value
          }
        />

        <MetricCard
          label="Amarillas"
          value={
            m.yellowCardsAverage
              .value
          }
        />

        <MetricCard
          label="Precisión pases"
          value={
            m.passAccuracyPct
              .value
          }
          suffix="%"
        />

      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">

        <div className="flex flex-wrap items-center justify-between gap-2">

          <span className="text-sm font-medium text-slate-600">
            Posesión
          </span>

          <span className="font-bold text-slate-900">

            {formatNumber(
              m.possessionAverage
                .value
            )}

            {m.possessionAverage
                .value !==
              null
              ? "%"
              : ""}

          </span>

        </div>

        <p className="mt-2 text-xs text-slate-500">

          Cobertura:{" "}

          {formatNumber(
            m.possessionAverage
              .coveragePct,
            1
          )}

          % · Muestra:{" "}

          {
            m.possessionAverage
              .sampleSize
          }

        </p>

      </div>

    </section>
  );
}

// =========================================================
// TEAM BLOCK
// =========================================================

function TeamBlock({
  analysis,
}: {
  analysis:
    TeamAnalysis;
}) {
  const contextualName =
    analysis
      .contextualVenue ===
    "home"
      ? "Local"
      : "Visitante";

  return (
    <div className="space-y-6">

      <div>

        <h3 className="text-2xl font-black text-slate-900">
          {
            analysis
              .team
              .nombre
          }
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Rendimiento general y contexto del próximo encuentro
        </p>

      </div>

      <div className="grid gap-5 xl:grid-cols-3">

        <WindowCard
          title="Últimos 5"
          summary={
            analysis
              .overall
              .windows[5]
          }
        />

        <WindowCard
          title="Últimos 10"
          summary={
            analysis
              .overall
              .windows[10]
          }
        />

        <WindowCard
          title="Últimos 20"
          summary={
            analysis
              .overall
              .windows[20]
          }
        />

      </div>

      <div>

        <div className="mb-4">

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Contexto {contextualName}
          </p>

          <h4 className="mt-1 text-xl font-bold text-slate-900">
            Rendimiento según condición del próximo partido
          </h4>

        </div>

        <div className="grid gap-5 xl:grid-cols-3">

          <WindowCard
            title={`${contextualName} · últimos 5`}
            summary={
              analysis
                .contextual
                .windows[5]
            }
          />

          <WindowCard
            title={`${contextualName} · últimos 10`}
            summary={
              analysis
                .contextual
                .windows[10]
            }
          />

          <WindowCard
            title={`${contextualName} · últimos 20`}
            summary={
              analysis
                .contextual
                .windows[20]
            }
          />

        </div>

      </div>

    </div>
  );
}

// =========================================================
// DASHBOARD
// =========================================================

export async function AnalysisDashboard({
  analysis,
  modelPerformance = null,
}: {
  analysis:
    Analysis;
  modelPerformance?:
    HistoricalModelPerformance | null;
}) {
  /*
   * =======================================================
   * CONTEXTO TÁCTICO / JUGADORES
   * =======================================================
   *
   * La información ya está almacenada
   * en Supabase.
   */
  const {
    analysis: tacticalAnalysis,
    unavailableReason: tacticalUnavailableReason,
  } = await loadOptionalTacticalAnalysis(
    getLiveTacticalAnalysis
  );

  // =======================================================
  // ENCONTRAR BARCELONA EN EL MOTOR TÁCTICO
  // =======================================================

  const barcelonaId =
    String(
      analysis
        .barcelona
        .team
        .id
    );

  const barcaTactical =
    tacticalAnalysis
      ? String(
          tacticalAnalysis
            .teamA
            .id
        ) ===
        barcelonaId
        ? tacticalAnalysis
            .teamA
        : String(
              tacticalAnalysis
                .teamB
                .id
            ) ===
            barcelonaId
          ? tacticalAnalysis
              .teamB
          : null
      : null;

  // =======================================================
  // ÚLTIMO PARTIDO DE BARCELONA
  // =======================================================

  /*
   * analysis.barcelona.series está ordenado:
   *
   * antiguo -> reciente
   *
   * Por lo tanto .at(-1) corresponde
   * al último partido terminado.
   */
  const lastBarcelonaMatch =
    analysis
      .barcelona
      .series
      .at(-1);

  const lastMatchValidationHref =
    getPostmatchValidationHref(
      lastBarcelonaMatch?.matchId
    );

  /*
   * =======================================================
   * MODELOS DE SIMULACIÓN
   * =======================================================
   */

  const simulations = {
    // -----------------------------------------------------
    // Simulation V1.2
    // -----------------------------------------------------

    v12:
      simulateMatchV12(
        analysis,
        tacticalAnalysis,
        10_000
      ),

    // -----------------------------------------------------
    // Dixon-Coles
    // -----------------------------------------------------

    dixonColes:
      simulateMatchDixonColes(
        analysis,
        10_000
      ),

    // -----------------------------------------------------
    // Poisson reciente
    // -----------------------------------------------------

    recencyPoisson:
      simulateMatchRecencyPoisson(
        analysis,
        10_000
      ),

    // -----------------------------------------------------
    // Bootstrap histórico
    // -----------------------------------------------------

    bootstrap:
      simulateMatchBootstrap(
        analysis,
        10_000
      ),
  };

  const matchDate =
    new Date(
      analysis
        .nextMatch
        .date
    );

  return (
    <main className="bg-slate-100 py-12">

      <div className="mx-auto max-w-[1500px] px-4 md:px-8">

        {/* =================================================
            HEADER
        ================================================= */}

        <div className="mb-10">

          <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-700">
            Laboratorio estadístico · 4 modelos
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 md:text-4xl">
            Análisis del próximo partido
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            El encuentro se analiza con cuatro metodologías
            independientes: Simulation V1.2, Dixon-Coles,
            Poisson con mayor peso a la forma reciente y
            Bootstrap histórico.
          </p>

        </div>

        {/* =================================================
            PROTAGONISTAS DEL ÚLTIMO PARTIDO
        ================================================= */}

        {barcaTactical ? (

          <LastMatchProtagonists
            team={
              barcaTactical
            }
            lastMatch={
              lastBarcelonaMatch
                ? {
                    opponentName:
                      lastBarcelonaMatch
                        .opponentName,

                    date:
                      lastBarcelonaMatch
                        .date,

                    competition:
                      lastBarcelonaMatch
                        .competition
                        .nombre,
                  }
                : null
            }
          />

        ) : tacticalUnavailableReason ? (
          <section className="mb-10 rounded-3xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-800">
              Contexto táctico e individual pendiente
            </p>
            <p className="mt-2 text-sm text-amber-950">
              {tacticalUnavailableReason} Los protagonistas individuales y los eventos por jugador en Simulation V1.2 aparecerán cuando se sincronicen los registros de jugadores del rival. El resto de métricas, simulaciones y validación histórica siguen operativos.
            </p>
          </section>
        ) : null}

        {lastBarcelonaMatch && lastMatchValidationHref ? (
          <section className="mb-10 flex flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between md:p-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-slate-500">
                Último partido finalizado
              </p>
              <h3 className="mt-2 text-2xl font-black text-slate-900">
                {analysis.barcelona.team.nombre} vs {lastBarcelonaMatch.opponentName}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Resultado: {lastBarcelonaMatch.goalsFor ?? "N/D"} - {lastBarcelonaMatch.goalsAgainst ?? "N/D"}
              </p>
            </div>
            <Link
              href={lastMatchValidationHref}
              className="inline-flex w-fit items-center rounded-full bg-[#a50044] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8e003d]"
            >
              Comparar predicciones
            </Link>
          </section>
        ) : null}

        {/* =================================================
            PRÓXIMO PARTIDO
        ================================================= */}

        <section className="mb-10 overflow-hidden rounded-3xl bg-gradient-to-r from-blue-950 via-blue-900 to-red-900 p-6 text-white shadow-xl md:p-8">

          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-200">
            Próximo partido
          </p>

          <div className="mt-5 flex flex-col items-center justify-between gap-6 md:flex-row">

            {/* LOCAL */}

            <div className="text-center md:text-left">

              <p className="text-3xl font-black md:text-4xl">
                {
                  analysis
                    .nextMatch
                    .home
                    .nombre
                }
              </p>

              <p className="mt-2 text-sm text-blue-200">
                Local
              </p>

            </div>

            {/* PARTIDO */}

            <div className="text-center">

              <div className="text-xl font-black text-blue-100">
                VS
              </div>

              <p className="mt-3 text-sm font-semibold">
                {
                  analysis
                    .nextMatch
                    .competition
                    .nombre
                }
              </p>

              <p className="mt-1 text-sm text-blue-200">
                {matchDate.toLocaleString(
                  "es-CL",
                  {
                    dateStyle:
                      "medium",

                    timeStyle:
                      "short",

                    timeZone:
                      "America/Santiago",
                  }
                )}
              </p>

            </div>

            {/* VISITANTE */}

            <div className="text-center md:text-right">

              <p className="text-3xl font-black md:text-4xl">
                {
                  analysis
                    .nextMatch
                    .away
                    .nombre
                }
              </p>

              <p className="mt-2 text-sm text-blue-200">
                Visitante
              </p>

            </div>

          </div>

        </section>

        {/* =================================================
            COMPARACIÓN ESTADÍSTICA DE EQUIPOS
        ================================================= */}

        <MatchComparison
          analysis={
            analysis
          }
        />

        {/* =================================================
            LABORATORIO DE SIMULACIONES
        ================================================= */}

        <SimulationModelSwitcher
          simulations={
            simulations
          }
          modelPerformance={
            modelPerformance
          }
        />

        {/* =================================================
            RENDIMIENTO HISTÓRICO DE MODELOS
        ================================================= */}

        <ModelPerformanceSummary
          performance={
            modelPerformance
          }
        />

        {/* =================================================
            TENDENCIAS
        ================================================= */}

        <TrendsCharts
          analysis={
            analysis
          }
        />

        {/* =================================================
            ESTADÍSTICAS DETALLADAS
        ================================================= */}

        <div className="space-y-14">

          <TeamBlock
            analysis={
              analysis
                .barcelona
            }
          />

          <div className="border-t border-slate-300" />

          <TeamBlock
            analysis={
              analysis
                .rival
            }
          />

        </div>

      </div>

    </main>
  );
}
