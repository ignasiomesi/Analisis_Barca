import Link from "next/link";

import { AnalysisDashboard } from "@/components/AnalysisDashboard";
import { getHistoricalModelPerformance } from "@/lib/read-model-performance";
import { getStatisticalAnalysis } from "@/lib/statistical-engine";

export default async function HomePage() {
  const [analysis, modelPerformance] = await Promise.all([
    getStatisticalAnalysis(),
    getHistoricalModelPerformance(),
  ]);

  return (
    <>
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
        <div className="flex justify-end">
          <Link
            href="/tactica"
            className="rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:border-neutral-500 hover:bg-neutral-800"
          >
            Ir al análisis táctico →
          </Link>
        </div>
      </div>

      <AnalysisDashboard
        analysis={analysis}
        modelPerformance={modelPerformance}
      />
    </>
  );
}