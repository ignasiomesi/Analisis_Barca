type CompetitionSelectorProps = {
  competitions: string[];
  selectedCompetition: string;
  onSelect: (competition: string) => void;
};

export function CompetitionSelector({
  competitions,
  selectedCompetition,
  onSelect,
}: CompetitionSelectorProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {competitions.map((competition) => {
        const isActive = competition === selectedCompetition;

        return (
          <button
            key={competition}
            type="button"
            onClick={() => onSelect(competition)}
            className={[
              "rounded-full border px-4 py-2 text-sm font-semibold",
              isActive
                ? "border-[#004d98] bg-[#004d98] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#a50044] hover:text-[#a50044]",
            ].join(" ")}
          >
            {competition}
          </button>
        );
      })}
    </div>
  );
}
