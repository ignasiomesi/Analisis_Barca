export function MatchScore({ home, away }: { home: string | number; away: string | number }) {
  return (
    <div className="flex min-w-[120px] items-center justify-center gap-3 rounded-full bg-slate-100 px-3 py-2 text-lg font-bold text-slate-800">
      <span>{home}</span>
      <span className="text-slate-400">-</span>
      <span>{away}</span>
    </div>
  );
}
