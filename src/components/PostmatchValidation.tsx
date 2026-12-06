import { MatchScore } from "@/components/MatchScore";
import { POSTMATCH_MODELS } from "@/lib/postmatch-validation";
import type { PostmatchValidation as Validation } from "@/types/postmatch-validation";

const format = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value)
  ? new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(value) : "N/D";
const percent = (value: number | null | undefined) => value == null ? "N/D" : `${format(value)} %`;
const errorPair = (home: { absoluteError: number } | null | undefined, away: { absoluteError: number } | null | undefined) => `${home ? format(home.absoluteError) : "N/D"} / ${away ? format(away.absoluteError) : "N/D"}`;
const outcomeLabel = (value: string, homeName: string, awayName: string) => value === "1" ? `${homeName} (1)` : value === "2" ? `${awayName} (2)` : value === "X" ? "Empate (X)" : value;
type ActualStatistics = {
  corners?: { home: number | string | null; away: number | string | null };
  yellowCards?: { home: number | string | null; away: number | string | null };
};

const numericOrNull = (value: number | string | null | undefined) => typeof value === "number" && Number.isFinite(value) ? value : null;

const MODEL_DESCRIPTIONS: Record<string, string> = {
  "simulation-v1.2": "Combina estadísticas y datos tácticos.",
  "dixon-coles-v1": "Modelo estadístico especializado en resultados y marcadores de pocos goles.",
  "recency-poisson-v1": "Da más peso a los partidos recientes.",
  "historical-bootstrap-v1": "Reutiliza patrones observados en partidos históricos.",
};

function ExplanationTooltip({ label, description, id }: { label: string; description: string; id: string }) {
  return (
    <span className="group relative inline-flex max-w-full">
      <button
        type="button"
        aria-label={`Explicación de ${label}`}
        aria-describedby={id}
        title={description}
        className="inline-flex max-w-full items-center gap-1 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-[#a50044] focus-visible:ring-offset-2"
      >
        <span>{label}</span>
        <span aria-hidden="true" className="text-[10px] font-bold text-slate-400">ⓘ</span>
      </button>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-20 mb-2 w-64 -translate-y-1 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs font-normal leading-5 text-white opacity-0 shadow-lg transition-opacity group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
      >
        {description}
      </span>
    </span>
  );
}

function HitBadge({ hit }: { hit: boolean | null }) {
  return <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${hit === true ? "bg-emerald-100 text-emerald-800" : hit === false ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-600"}`}>
    {hit === true ? "Acertado" : hit === false ? "Fallado" : "Indeterminado"}
  </span>;
}

export function PostmatchValidation({ validation, homeName, awayName, actualStatistics }: { validation: Validation; homeName: string; awayName: string; actualStatistics?: ActualStatistics }) {
  const actualCorners = {
    home: numericOrNull(actualStatistics?.corners?.home) ?? validation.actual.corners?.home ?? null,
    away: numericOrNull(actualStatistics?.corners?.away) ?? validation.actual.corners?.away ?? null,
  };
  const actualYellowCards = {
    home: numericOrNull(actualStatistics?.yellowCards?.home) ?? validation.actual.yellowCards?.home ?? null,
    away: numericOrNull(actualStatistics?.yellowCards?.away) ?? validation.actual.yellowCards?.away ?? null,
  };
  const columns = [
    { label: "Modelo", description: "Modelo que generó la predicción prepartido." },
    { label: "Resultado pronosticado (1X2)", description: "1 significa victoria local, X empate y 2 victoria visitante." },
    { label: "¿Acertó el resultado?", description: "Indica si el modelo acertó quién ganó o si hubo empate." },
    { label: "Marcador pronosticado", description: "Marcador con mayor probabilidad según el modelo." },
    { label: "¿Acertó el marcador exacto?", description: "Indica si el marcador pronosticado coincidió exactamente con el resultado." },
    { label: "Resultado real", description: "Resultado 1X2 que ocurrió en el partido." },
    { label: "Marcador real", description: "Marcador final registrado oficialmente." },
    { label: "Probabilidad del resultado real", description: "Probabilidad que el modelo había asignado al resultado que finalmente ocurrió." },
    { label: "Probabilidad del marcador real", description: "Probabilidad que el modelo había asignado al marcador exacto final." },
    { label: `Goles esperados — ${homeName} / ${awayName}`, description: "Promedio de goles que el modelo esperaba para cada equipo." },
    { label: `Error absoluto de goles — ${homeName} / ${awayName}`, description: "Distancia entre el valor pronosticado y el valor real. Mientras más cercano a cero, mejor." },
    { label: `Córners pronosticados — ${homeName} / ${awayName}`, description: "Cantidad media de córners que el modelo esperaba para cada equipo." },
    { label: `Córners reales — ${homeName} / ${awayName}`, description: "Cantidad de córners registrados oficialmente en el partido." },
    { label: `Error absoluto de córners — ${homeName} / ${awayName}`, description: "Distancia entre los córners pronosticados y los córners reales. Mientras más cercano a cero, mejor." },
    { label: `Amarillas pronosticadas — ${homeName} / ${awayName}`, description: "Cantidad media de tarjetas amarillas que el modelo esperaba para cada equipo." },
    { label: `Amarillas reales — ${homeName} / ${awayName}`, description: "Cantidad de tarjetas amarillas registradas oficialmente en el partido." },
    { label: `Error absoluto de amarillas — ${homeName} / ${awayName}`, description: "Distancia entre las amarillas pronosticadas y las amarillas reales. Mientras más cercano a cero, mejor." },
  ];
  return (
    <section id="postmatch-validation" aria-labelledby="postmatch-validation-title" className="mt-8 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 id="postmatch-validation-title" className="text-xl font-black text-slate-900">Validación postpartido</h2>
          <p className="mt-2 text-sm text-slate-600">Resultado real · {homeName} vs {awayName} · 1X2: {validation.actual.outcome}</p>
        </div>
        <MatchScore home={validation.actual.homeGoals} away={validation.actual.awayGoals} />
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <caption className="pb-4 text-left text-xs text-slate-500">Comparación con las predicciones guardadas antes del partido. Valores por equipo: local / visitante.</caption>
          <thead className="border-b border-slate-200 text-xs text-slate-500">
            <tr>{columns.map((column, index) => <th key={column.label} scope="col" className="px-3 py-3 font-semibold"><ExplanationTooltip label={column.label} description={column.description} id={`postmatch-column-tooltip-${index}`} /></th>)}</tr>
          </thead>
          <tbody>
            {POSTMATCH_MODELS.map(version => {
              const model = validation.models[version];
              const corners = model.expectedCornersVsObserved ?? { home: null, away: null };
              const yellowCards = model.expectedYellowCardsVsObserved ?? { home: null, away: null };
              return <tr key={version} className="border-b border-slate-100 align-top last:border-0">
                <th scope="row" className="px-3 py-4 font-semibold text-slate-800"><ExplanationTooltip label={version} description={MODEL_DESCRIPTIONS[version] ?? "Modelo de predicción prepartido."} id={`postmatch-model-tooltip-${version}`} /></th>
                <td className="px-3 py-4">{model.outcome.predicted?.map(value => outcomeLabel(value, homeName, awayName)).join(" / ") ?? "N/D"}</td>
                <td className="px-3 py-4"><HitBadge hit={model.outcome.hit} /></td>
                <td className="px-3 py-4">{model.exactScore.mostLikely.map(row => row.score).join(" / ") || "N/D"}</td>
                <td className="px-3 py-4"><HitBadge hit={model.exactScore.hit} /></td>
                <td className="px-3 py-4">{outcomeLabel(validation.actual.outcome, homeName, awayName)}</td>
                <td className="px-3 py-4">{validation.actual.score}</td>
                <td className="px-3 py-4">{percent(model.outcome.realOutcomeProbabilityPct)}</td>
                <td className="px-3 py-4">{percent(model.exactScore.realScoreProbabilityPct)}</td>
                <td className="px-3 py-4">{format(model.expectedGoalsVsObserved.home?.predicted)} / {format(model.expectedGoalsVsObserved.away?.predicted)}</td>
                <td className="px-3 py-4">{format(model.expectedGoalsVsObserved.home?.absoluteError)} / {format(model.expectedGoalsVsObserved.away?.absoluteError)}</td>
                <td className="px-3 py-4">{format(corners.home?.predicted)} / {format(corners.away?.predicted)}</td>
                <td className="px-3 py-4">{format(actualCorners.home)} / {format(actualCorners.away)}</td>
                <td className="px-3 py-4">{errorPair(corners.home, corners.away)}</td>
                <td className="px-3 py-4">{format(yellowCards.home?.predicted)} / {format(yellowCards.away?.predicted)}</td>
                <td className="px-3 py-4">{format(actualYellowCards.home)} / {format(actualYellowCards.away)}</td>
                <td className="px-3 py-4">{errorPair(yellowCards.home, yellowCards.away)}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">N/D indica un campo no disponible; no equivale a cero. Los goles, córners y amarillas esperados se comparan con sus valores observados. Los empates entre predicciones se conservan.</p>
      <p className="mt-2 text-xs text-slate-500">Evaluado el {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(validation.evaluatedAt))}.</p>
    </section>
  );
}
