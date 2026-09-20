"use client";

import { useMemo, useState } from "react";
import { CompetitionSelector } from "@/components/CompetitionSelector";
import { MatchCard } from "@/components/MatchCard";
import { SeasonSelector } from "@/components/SeasonSelector";
import type { SeasonGroup } from "@/types/football";

type BarcelonaDashboardProps = {
  seasons: SeasonGroup[];
};

export function BarcelonaDashboard({ seasons }: BarcelonaDashboardProps) {
  const seasonOptions = seasons.map((season) => season.season);
  const [selectedSeason, setSelectedSeason] = useState<string>(seasonOptions[0] ?? "2021/22");

  const seasonData = useMemo(
    () => seasons.find((season) => season.season === selectedSeason) ?? seasons[0],
    [selectedSeason, seasons],
  );

  const competitionOptions = seasonData?.competitions.map((competition) => competition.name) ?? [];
  const [selectedCompetition, setSelectedCompetition] = useState<string>(
    competitionOptions[0] ?? "LaLiga",
  );

  const competitionData = useMemo(
    () =>
      seasonData?.competitions.find((competition) => competition.name === selectedCompetition) ??
      seasonData?.competitions[0],
    [seasonData, selectedCompetition],
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#a50044]">
              Estadísticas Barça
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">
              Estadísticas del FC Barcelona
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
              desde la salida de Lionel Messi, con una primera versión centrada en partidos oficiales.
            </p>
          </div>
          <div className="hidden h-20 w-20 rounded-full bg-[#004d98] text-center text-3xl leading-[80px] text-white shadow-sm md:block">
            FCB
          </div>
        </div>

        <div className="border-t border-slate-200 pt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            Temporadas
          </p>
          <SeasonSelector
            seasons={seasonOptions}
            selectedSeason={selectedSeason}
            onSelect={(value) => {
              setSelectedSeason(value);
              const nextSeason = seasons.find((season) => season.season === value);
              const nextCompetition = nextSeason?.competitions[0]?.name ?? "LaLiga";
              setSelectedCompetition(nextCompetition);
            }}
          />
        </div>

        <div className="mt-8 border-t border-slate-200 pt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            Competición
          </p>
          <CompetitionSelector
            competitions={competitionOptions}
            selectedCompetition={selectedCompetition}
            onSelect={setSelectedCompetition}
          />
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-900">{selectedSeason}</h2>
          <span className="rounded-full bg-[#d9b34c]/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#004d98]">
            {selectedCompetition}
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {competitionData && competitionData.matches.length > 0 ? (
            competitionData.matches.map((match) => <MatchCard key={match.id} match={match} />)
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-slate-600">
              No hay partidos disponibles todavía para esta temporada y competición.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
