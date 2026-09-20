type SeasonSelectorProps = {
  seasons: string[];
  selectedSeason: string;
  onSelect: (season: string) => void;
};

export function SeasonSelector({ seasons, selectedSeason, onSelect }: SeasonSelectorProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {seasons.map((season) => {
        const isActive = season === selectedSeason;

        return (
          <button
            key={season}
            type="button"
            onClick={() => onSelect(season)}
            className={[
              "rounded-full border px-4 py-2 text-sm font-semibold shadow-sm",
              isActive
                ? "border-[#a50044] bg-[#a50044] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#004d98] hover:text-[#004d98]",
            ].join(" ")}
          >
            {season}
          </button>
        );
      })}
    </div>
  );
}
