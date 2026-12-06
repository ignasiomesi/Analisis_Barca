export function getPostmatchValidationHref(
  matchId: number | null | undefined
) {
  return typeof matchId === "number" && Number.isSafeInteger(matchId) && matchId > 0
    ? `/partidos/${matchId}#postmatch-validation`
    : null;
}
