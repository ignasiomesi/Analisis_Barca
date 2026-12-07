import { POSTMATCH_MODELS } from "@/lib/postmatch-validation";
import type {
  HistoricalModelPerformance,
  MetricSummary,
} from "@/types/model-performance";

const formatDecimal = (value: number | null, digits = 2) =>
  typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value)
    : "N/D";

const formatPercent = (ratio: number | null, digits = 1) =>
  typeof ratio === "number" && Number.isFinite(ratio)
    ? `${formatDecimal(ratio * 100, digits)} %`
    : "N/D";

function MetricCell({
  metric,
  digits = 2,
}: {
  metric: MetricSummary;
  digits?: number;
}) {
  if (metric.n === 0 || metric.value === null) {
    return (
      <span className="text-slate-400">
        N/D <span className="text-xs">(n=0)</span>
      </span>
    );
  }

  return (
    <span className="font-medium text-slate-900">
      {formatDecimal(metric.value, digits)}{" "}
      <span className="text-xs font-normal text-slate-500">
        (n={metric.n})
      </span>
    </span>
  );
}

export function ModelPerformanceSummary({
  performance,
}: {
  performance: HistoricalModelPerformance | null;
}) {
  if (!performance || performance.totalValidatedMatches === 0) {
    return (
      <section
        aria-labelledby="model-performance-title"
        className="mb-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
          Validación histórica
        </p>
        <h2
          id="model-performance-title"
          className="mt-2 text-2xl font-black text-slate-900"
        >
          Rendimiento histórico de modelos
        </h2>
        <p className="mt-3 text-sm text-slate-600">
          Todavía no hay partidos finalizados con validación postpartido
          pre-kickoff registrada. Cuando se completen y validen encuentros, aquí
          se mostrará la comparativa acumulada de precisión, calibración y pesos
          sugeridos para el ensamble.
        </p>
      </section>
    );
  }

  const isInverseBrier = performance.weightingStrategy === "inverse_brier";

  return (
    <section
      aria-labelledby="model-performance-title"
      className="mb-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Validación histórica
          </p>
          <h2
            id="model-performance-title"
            className="mt-2 text-2xl font-black text-slate-900"
          >
            Rendimiento histórico de modelos
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Partidos validados pre-kickoff:{" "}
            <span className="font-semibold text-slate-900">
              {performance.totalValidatedMatches}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
              isInverseBrier
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {isInverseBrier
              ? "Estrategia: inverse_brier (ponderación dinámica)"
              : `Estrategia: uniform_fallback (muestra < ${performance.minSampleForWeighting} partidos)`}
          </span>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="pb-4 text-left text-xs text-slate-500">
            Comparativa acumulada sobre snapshots congelados antes del kickoff.
            En Brier Score y MAE, un valor menor indica mejor desempeño.
          </caption>
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">
                Modelo
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Acierto 1X2
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Brier Score
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                MAE Goles
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                MAE Córners
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                MAE Amarillas
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Peso ensamble
              </th>
            </tr>
          </thead>
          <tbody>
            {POSTMATCH_MODELS.map((version) => {
              const row = performance.models[version];
              return (
                <tr
                  key={version}
                  className="border-b border-slate-100 last:border-0"
                >
                  <th
                    scope="row"
                    className="px-3 py-4 font-semibold text-slate-900"
                  >
                    {version}
                  </th>
                  <td className="px-3 py-4">
                    {row.hitRate1x2.n > 0 ? (
                      <span className="font-medium text-slate-900">
                        {formatPercent(row.hitRate1x2.value)}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({row.hitRate1x2.hits}/{row.hitRate1x2.n})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        N/D <span className="text-xs">(0/0)</span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-4">
                    <MetricCell metric={row.brierScore} digits={3} />
                  </td>
                  <td className="px-3 py-4">
                    <MetricCell metric={row.maeGoalsTotal} digits={2} />
                  </td>
                  <td className="px-3 py-4">
                    <MetricCell metric={row.maeCornersTotal} digits={2} />
                  </td>
                  <td className="px-3 py-4">
                    <MetricCell metric={row.maeYellowCardsTotal} digits={2} />
                  </td>
                  <td className="px-3 py-4 font-semibold text-slate-900">
                    {formatPercent(row.suggestedWeight)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        N/D indica ausencia de datos para esa métrica y nunca se interpreta como
        cero. Los empates modales en 1X2 se excluyen del denominador de acierto.
      </p>
    </section>
  );
}
