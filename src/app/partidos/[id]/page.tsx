import Link from "next/link";
import { notFound } from "next/navigation";
import { getMatchById } from "@/lib/football-api";
import { getSavedPostmatchValidation } from "@/lib/read-postmatch-validation";
import { PostmatchValidation } from "@/components/PostmatchValidation";

export default async function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const match = await getMatchById(id);

  if (!match) {
    notFound();
  }

  const validation = await getSavedPostmatchValidation(match.id, match.status);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="text-sm font-semibold text-[#004d98] hover:text-[#a50044]">
          ← Volver
        </Link>
        <span className="rounded-full bg-[#a50044]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#a50044]">
          {match.competition}
        </span>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{match.round}</p>
            <h1 className="mt-2 text-3xl font-black text-slate-900">
              {match.homeTeam.name} {match.scoreLabel} {match.awayTeam.name}
            </h1>
          </div>
          <div className="text-left text-sm text-slate-600 sm:text-right">
            <p>{match.date}</p>
            <p>{match.venue ?? "No disponible"}</p>
            <p>{match.referee ?? "No disponible"}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Resultado</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{match.scoreLabel}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Fecha</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{match.date}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Competición</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{match.competition}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Ronda</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{match.round}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Estado</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{match.status ?? "No disponible"}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">⚽ Goles</h2>
            <ul className="space-y-2 text-sm text-slate-700">
              {match.goals.length > 0 ? (
                match.goals.map((goal) => (
                  <li key={`${goal.player}-${goal.minute}-${goal.team}`}>
                    {goal.player} — {goal.minute}
                    {goal.assist ? `, asistencia: ${goal.assist}` : ""}
                    {goal.ownGoal ? " (autogol)" : ""}
                    {goal.penalty ? " (penalti)" : ""}
                  </li>
                ))
              ) : (
                <li>No disponible</li>
              )}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">🟨 / 🟥 Tarjetas</h2>
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Amarillas: {match.homeTeam.name} {match.yellowCards?.home ?? "No disponible"} | {match.awayTeam.name} {match.yellowCards?.away ?? "No disponible"}</li>
              <li>Rojas: {match.homeTeam.name} {match.redCards?.home ?? "No disponible"} | {match.awayTeam.name} {match.redCards?.away ?? "No disponible"}</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">🚩 Córners</h2>
            <p className="text-sm text-slate-700">
              {match.homeTeam.name}: {match.corners?.home ?? "No disponible"} | {match.awayTeam.name}: {match.corners?.away ?? "No disponible"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">📊 Posesión</h2>
            <p className="text-sm text-slate-700">
              {match.homeTeam.name}: {match.possession?.home ?? "No disponible"} | {match.awayTeam.name}: {match.possession?.away ?? "No disponible"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">🎯 Tiros</h2>
            <p className="text-sm text-slate-700">
              Total: {match.homeTeam.name} {match.shots?.home ?? "No disponible"} | {match.awayTeam.name} {match.shots?.away ?? "No disponible"}
            </p>
            <p className="mt-2 text-sm text-slate-700">
              A puerta: {match.homeTeam.name} {match.shotsOnTarget?.home ?? "No disponible"} | {match.awayTeam.name} {match.shotsOnTarget?.away ?? "No disponible"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h2 className="mb-4 text-lg font-bold text-slate-900">⚠️ Faltas / fuera de juego</h2>
            <p className="text-sm text-slate-700">
              Faltas: {match.homeTeam.name} {match.fouls?.home ?? "No disponible"} | {match.awayTeam.name} {match.fouls?.away ?? "No disponible"}
            </p>
            <p className="mt-2 text-sm text-slate-700">
              Fuera de juego: {match.homeTeam.name} {match.offsides?.home ?? "No disponible"} | {match.awayTeam.name} {match.offsides?.away ?? "No disponible"}
            </p>
          </div>
        </div>
      </section>
      {validation && <PostmatchValidation validation={validation} homeName={match.homeTeam.name} awayName={match.awayTeam.name} actualStatistics={{ corners: match.corners, yellowCards: match.yellowCards }} />}
    </main>
  );
}
