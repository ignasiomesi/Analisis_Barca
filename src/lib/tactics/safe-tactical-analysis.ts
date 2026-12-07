export type SafeTacticalAnalysisResult<T> = {
  analysis: T | null;
  unavailableReason: string | null;
};

export async function loadOptionalTacticalAnalysis<T>(
  loader: () => Promise<T>
): Promise<SafeTacticalAnalysisResult<T>> {
  try {
    const analysis = await loader();
    return {
      analysis,
      unavailableReason: null,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message.trim()
        : "No hay datos tácticos individuales disponibles para ambos equipos.";

    return {
      analysis: null,
      unavailableReason: message,
    };
  }
}
