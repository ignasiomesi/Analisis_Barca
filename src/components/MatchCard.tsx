import Link from "next/link";
import type { Match } from "@/types/football";
import { MatchScore } from "@/components/MatchScore";

type MatchCardProps = {
  match: Match;
};

export function MatchCard({ match }: MatchCardProps) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-4 text-sm text-slate-500">
        <span>{match.competition}</span>
        <span>{match.round}</span>
      </div>

      <div className="mb-3 text-sm text-slate-500">{match.date}</div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 text-left">
          {match.homeTeam.logo ? (
            <img src={match.homeTeam.logo} alt="" className="mb-2 h-10 w-10 object-contain" />
          ) : null}
          <p className="font-semibold text-slate-800">{match.homeTeam.name}</p>
        </div>

        <MatchScore home={match.homeTeam.score ?? "No disponible"} away={match.awayTeam.score ?? "No disponible"} />

        <div className="flex-1 text-right">
          {match.awayTeam.logo ? (
            <img src={match.awayTeam.logo} alt="" className="mb-2 ml-auto h-10 w-10 object-contain" />
          ) : null}
          <p className="font-semibold text-slate-800">{match.awayTeam.name}</p>
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-700">
        <div>
          <p className="mb-1 font-semibold text-slate-800">⚽ Goles</p>
          <ul className="space-y-1">
            {match.goals.length > 0 ? (
              match.goals.map((goal) => (
                <li key={`${goal.player}-${goal.minute}-${goal.team}`}>
                  {goal.player} {goal.minute}{goal.assist ? `, asistencia: ${goal.assist}` : ""}
                </li>
              ))
            ) : (
              <li>No disponible</li>
            )}
          </ul>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-800">🟨 Amarillas</p>
            <p>
              {match.homeTeam.name}: {match.yellowCards?.home ?? "No disponible"}
            </p>
            <p>
              {match.awayTeam.name}: {match.yellowCards?.away ?? "No disponible"}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">🚩 Córners</p>
            <p>{match.homeTeam.name}: {match.corners?.home ?? "No disponible"}</p>
            <p>{match.awayTeam.name}: {match.corners?.away ?? "No disponible"}</p>
          </div>
        </div>

        <div>
          <p className="font-semibold text-slate-800">🟥 Rojas</p>
          <p>{match.homeTeam.name}: {match.redCards?.home ?? "No disponible"}</p>
          <p>{match.awayTeam.name}: {match.redCards?.away ?? "No disponible"}</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-800">Posesión</p>
            <p>{match.homeTeam.name}: {match.possession?.home ?? "No disponible"}</p>
            <p>{match.awayTeam.name}: {match.possession?.away ?? "No disponible"}</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Tiros</p>
            <p>{match.homeTeam.name}: {match.shots?.home ?? "No disponible"}</p>
            <p>{match.awayTeam.name}: {match.shots?.away ?? "No disponible"}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Link
          href={`/partidos/${match.id}#postmatch-validation`}
          className="inline-flex items-center rounded-full border border-[#a50044] px-4 py-2 text-sm font-semibold text-[#a50044] hover:bg-pink-50"
        >
          Comparar predicciones
        </Link>
        <Link
          href={`/partidos/${match.id}`}
          className="inline-flex items-center rounded-full bg-[#a50044] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8e003d]"
        >
          Ver estadísticas completas
        </Link>
      </div>
    </article>
  );
}
