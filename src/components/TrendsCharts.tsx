"use client";

import {
  useMemo,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  getStatisticalAnalysis,
} from "@/lib/statistical-engine";

type Analysis =
  Awaited<
    ReturnType<
      typeof getStatisticalAnalysis
    >
  >;

type TeamSeries =
  Analysis["barcelona"]["series"];

type SeriesRow =
  TeamSeries[number];

type ChartRow =
  SeriesRow & {
    label: string;
    teamName: string;

    goalsForMA5:
      number | null;

    shotsMA5:
      number | null;

    cornersMA5:
      number | null;

    yellowCardsMA5:
      number | null;
  };

function formatNumber(
  value: number | null
) {
  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return "N/D";
  }

  return Number(
    value.toFixed(2)
  ).toString();
}

function movingAverage(
  rows: SeriesRow[],
  key:
    | "goalsFor"
    | "shots"
    | "corners"
    | "yellowCards"
) {
  const values =
    rows
      .map(
        (row) => row[key]
      )
      .filter(
        (
          value
        ): value is number =>
          typeof value ===
            "number" &&
          Number.isFinite(value)
      );

  if (
    values.length === 0
  ) {
    return null;
  }

  return Number(
    (
      values.reduce(
        (
          total,
          value
        ) =>
          total + value,
        0
      ) /
      values.length
    ).toFixed(2)
  );
}

function prepareData(
  series: TeamSeries,
  teamName: string
): ChartRow[] {
  return series.map(
    (
      row,
      index
    ) => {
      const window =
        series.slice(
          Math.max(
            0,
            index - 4
          ),
          index + 1
        );

      const hasFive =
        window.length === 5;

      return {
        ...row,

        teamName,

        label:
          new Date(
            row.date
          ).toLocaleDateString(
            "es-CL",
            {
              day: "2-digit",
              month: "2-digit",
            }
          ),

        goalsForMA5:
          hasFive
            ? movingAverage(
                window,
                "goalsFor"
              )
            : null,

        shotsMA5:
          hasFive
            ? movingAverage(
                window,
                "shots"
              )
            : null,

        cornersMA5:
          hasFive
            ? movingAverage(
                window,
                "corners"
              )
            : null,

        yellowCardsMA5:
          hasFive
            ? movingAverage(
                window,
                "yellowCards"
              )
            : null,
      };
    }
  );
}

type TooltipItem = {
  payload?: ChartRow;
};

function MatchTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipItem[];
}) {
  const row =
    payload?.[0]?.payload;

  if (
    !active ||
    !row
  ) {
    return null;
  }

  const date =
    new Date(
      row.date
    ).toLocaleDateString(
      "es-CL",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    );

  const isHome =
    row.venue === "home";

  const homeName =
    isHome
      ? row.teamName
      : row.opponentName;

  const awayName =
    isHome
      ? row.opponentName
      : row.teamName;

  const homeGoals =
    isHome
      ? row.goalsFor
      : row.goalsAgainst;

  const awayGoals =
    isHome
      ? row.goalsAgainst
      : row.goalsFor;

  return (
    <div className="min-w-[260px] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
        {date}
      </p>

      <p className="mt-2 text-base font-black text-slate-950">
        {homeName}{" "}
        {formatNumber(
          homeGoals
        )}
        {" - "}
        {formatNumber(
          awayGoals
        )}{" "}
        {awayName}
      </p>

      <p className="mt-1 text-xs font-semibold text-slate-500">
        {row.venue ===
        "home"
          ? `${row.teamName} · Local`
          : `${row.teamName} · Visitante`}

        {" · "}

        {
          row.competition
            .nombre
        }
      </p>

      <div className="my-3 border-t border-slate-200" />

      <div className="space-y-2 text-sm">

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Tiros
          </span>

          <strong className="text-slate-900">
            {formatNumber(
              row.shots
            )}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Tiros al arco
          </span>

          <strong className="text-slate-900">
            {formatNumber(
              row.shotsOnTarget
            )}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Córners
          </span>

          <strong className="text-slate-900">
            {formatNumber(
              row.corners
            )}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Amarillas
          </span>

          <strong className="text-slate-900">
            {formatNumber(
              row.yellowCards
            )}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Faltas
          </span>

          <strong className="text-slate-900">
            {formatNumber(
              row.fouls
            )}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Precisión de pase
          </span>

          <strong className="text-slate-900">
            {row.passAccuracyPct ===
            null
              ? "N/D"
              : `${formatNumber(
                  row.passAccuracyPct
                )}%`}
          </strong>
        </div>

        <div className="flex justify-between gap-8">
          <span className="text-slate-500">
            Posesión
          </span>

          <strong className="text-slate-900">
            {row.possession ===
            null
              ? "N/D"
              : `${formatNumber(
                  row.possession
                )}%`}
          </strong>
        </div>

      </div>
    </div>
  );
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h4 className="text-lg font-black text-slate-900">
          {title}
        </h4>

        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      </div>

      <div className="h-[310px] w-full">
        {children}
      </div>
    </div>
  );
}

export function TrendsCharts({
  analysis,
}: {
  analysis: Analysis;
}) {
  const [
    selectedTeam,
    setSelectedTeam,
  ] = useState<
    "barcelona" |
    "rival"
  >("barcelona");

  const team =
    selectedTeam ===
    "barcelona"
      ? analysis.barcelona
      : analysis.rival;

  const data =
    useMemo(
      () =>
        prepareData(
          team.series,
          team.team.nombre
        ),
      [
        team.series,
        team.team.nombre,
      ]
    );

  return (
    <section className="mb-12 rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm md:p-8">

      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Tendencias
          </p>

          <h3 className="mt-2 text-2xl font-black text-slate-950">
            Evolución de los últimos 20 partidos
          </h3>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Cada punto representa un partido oficial.
            Pasa el cursor sobre un punto para ver el encuentro
            y sus estadísticas.
          </p>
        </div>

        <div className="flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">

          <button
            type="button"
            onClick={() =>
              setSelectedTeam(
                "barcelona"
              )
            }
            className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
              selectedTeam ===
              "barcelona"
                ? "bg-blue-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {
              analysis
                .barcelona
                .team.nombre
            }
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedTeam(
                "rival"
              )
            }
            className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
              selectedTeam ===
              "rival"
                ? "bg-blue-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {
              analysis
                .rival
                .team.nombre
            }
          </button>

        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">

        {/* GOLES */}

        <ChartCard
          title="Goles"
          description="Goles anotados y recibidos partido a partido."
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={data}
            >
              <CartesianGrid
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                }}
              />

              <YAxis
                allowDecimals={
                  false
                }
              />

              <Tooltip
                content={
                  <MatchTooltip />
                }
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="goalsFor"
                name="Goles a favor"
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ r: 3 }}
              />

              <Line
                type="monotone"
                dataKey="goalsAgainst"
                name="Goles recibidos"
                stroke="#dc2626"
                strokeWidth={2}
                dot={{ r: 3 }}
              />

              <Line
                type="monotone"
                dataKey="goalsForMA5"
                name="Promedio móvil GF"
                stroke="#0f172a"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
              />

            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* TIROS */}

        <ChartCard
          title="Volumen ofensivo"
          description="Tiros totales y tiros al arco."
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={data}
            >
              <CartesianGrid
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                }}
              />

              <YAxis />

              <Tooltip
                content={
                  <MatchTooltip />
                }
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="shots"
                name="Tiros"
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={
                  false
                }
              />

              <Line
                type="monotone"
                dataKey="shotsOnTarget"
                name="Tiros al arco"
                stroke="#16a34a"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={
                  false
                }
              />

              <Line
                type="monotone"
                dataKey="shotsMA5"
                name="Promedio móvil tiros"
                stroke="#0f172a"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
              />

            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* CÓRNERS */}

        <ChartCard
          title="Córners"
          description="Cantidad de córners y evolución del promedio reciente."
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={data}
            >
              <CartesianGrid
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                }}
              />

              <YAxis
                allowDecimals={
                  false
                }
              />

              <Tooltip
                content={
                  <MatchTooltip />
                }
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="corners"
                name="Córners"
                stroke="#7c3aed"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={
                  false
                }
              />

              <Line
                type="monotone"
                dataKey="cornersMA5"
                name="Promedio móvil"
                stroke="#0f172a"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
              />

            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* TARJETAS */}

        <ChartCard
          title="Tarjetas amarillas"
          description="Evolución de la frecuencia disciplinaria."
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={data}
            >
              <CartesianGrid
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                }}
              />

              <YAxis
                allowDecimals={
                  false
                }
              />

              <Tooltip
                content={
                  <MatchTooltip />
                }
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="yellowCards"
                name="Amarillas"
                stroke="#ca8a04"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={
                  false
                }
              />

              <Line
                type="monotone"
                dataKey="yellowCardsMA5"
                name="Promedio móvil"
                stroke="#0f172a"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
              />

            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

      </div>
    </section>
  );
}