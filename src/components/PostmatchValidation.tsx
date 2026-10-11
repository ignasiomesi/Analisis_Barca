import { MatchScore } from "@/components/MatchScore";
import { POSTMATCH_MODELS } from "@/lib/postmatch-validation";
import type { PostmatchValidation as Validation } from "@/types/postmatch-validation";

const format = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value)
  ? new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(value) : "N/D";
const percent = (value: number | null | undefined) => value == null ? "N/D" : `${format(value)} %`;

function HitBadge({ hit }: { hit: boolean | null }) {
  return <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${hit === true ? "bg-emerald-100 text-emerald-800" : hit === false ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-600"}`}>
    {hit === true ? "Acertado" : hit === false ? "Fallado" : "Indeterminado"}
  </span>;
}

export function PostmatchValidation({ validation, homeName, awayName }: { validation: Validation; homeName: string; awayName: string }) {
  return (
    <section aria-labelledby="postmatch-validation-title" className="mt-8 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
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
            <tr>{["Modelo", "Predicción 1X2", "Acierto 1X2", "Marcador más probable", "Acierto exacto", "P(resultado real)", "P(marcador real)", "Goles esperados", "Error absoluto de goles"].map(label => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}</tr>
          </thead>
          <tbody>
            {POSTMATCH_MODELS.map(version => {
              const model = validation.models[version];
              return <tr key={version} className="border-b border-slate-100 align-top last:border-0">
                <th scope="row" className="px-3 py-4 font-semibold text-slate-800">{version}</th>
                <td className="px-3 py-4">{model.outcome.predicted?.join(" / ") ?? "N/D"}</td>
                <td className="px-3 py-4"><HitBadge hit={model.outcome.hit} /></td>
                <td className="px-3 py-4">{model.exactScore.mostLikely.map(row => row.score).join(" / ") || "N/D"}</td>
                <td className="px-3 py-4"><HitBadge hit={model.exactScore.hit} /></td>
                <td className="px-3 py-4">{percent(model.outcome.realOutcomeProbabilityPct)}</td>
                <td className="px-3 py-4">{percent(model.exactScore.realScoreProbabilityPct)}</td>
                <td className="px-3 py-4">{format(model.expectedGoalsVsObserved.home?.predicted)} / {format(model.expectedGoalsVsObserved.away?.predicted)}</td>
                <td className="px-3 py-4">{format(model.expectedGoalsVsObserved.home?.absoluteError)} / {format(model.expectedGoalsVsObserved.away?.absoluteError)}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">N/D indica un campo no disponible; no equivale a cero. Los goles esperados se comparan con los goles observados. Los empates entre predicciones se conservan.</p>
      <p className="mt-2 text-xs text-slate-500">Evaluado el {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(validation.evaluatedAt))}.</p>
    </section>
  );
}
