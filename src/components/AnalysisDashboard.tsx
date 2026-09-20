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
  MatchSimulator,
} from "@/components/MatchSimulator";

import {
  getLiveTacticalAnalysis,
} from "@/lib/tactics/live-matchup-analysis";

import {
  simulateMatchV12,
} from "@/lib/simulation/match-simulator-v1-2";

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
}: {
  analysis:
    Analysis;
}) {
  /*
   * =======================================================
   * CONTEXTO TÁCTICO / JUGADORES
   * =======================================================
   *
   * Esta información ya está almacenada
   * en Supabase.
   *
   * getLiveTacticalAnalysis() NO necesita
   * volver a consultar API-Football para
   * construir la pantalla.
   */
  const tacticalAnalysis =
    await getLiveTacticalAnalysis();

  /*
   * =======================================================
   * SIMULACIÓN V1.2
   * =======================================================
   *
   * Internamente:
   *
   * simulation-v1.1
   *        ↓
   * mismo Monte Carlo
   *        ↓
   * mismo marcador
   *        ↓
   * asignación de jugadores
   *        ↓
   * goles / asistencias / amarillas / minutos
   *
   * Por eso NO estamos sustituyendo V1.1.
   * V1.2 está construida encima de ella.
   */
  const simulation =
    simulateMatchV12(
      analysis,
      tacticalAnalysis,
      10_000
    );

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
            Motor estadístico V1.2
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 md:text-4xl">
            Análisis del próximo partido
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            La versión 1.2 conserva el modelo estadístico
            anterior y añade contexto individual de jugadores
            y roles tácticos recientes.
          </p>

        </div>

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
            COMPARACIÓN
        ================================================= */}

        <MatchComparison
          analysis={
            analysis
          }
        />

        {/* =================================================
            SIMULADOR V1.2
        ================================================= */}

        <MatchSimulator
          simulation={
            simulation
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