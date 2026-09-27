export const MODEL_VERSIONS = [
  "simulation-v1.2",
  "dixon-coles-v1",
  "recency-poisson-v1",
  "historical-bootstrap-v1",
];

export function matchHasStarted(match, now = Date.now()) {
  const status = String(match?.status ?? "")
    .trim()
    .toUpperCase();

  if (
    /^(LIVE|IN_PLAY|INPLAY|1H|2H|HT|ET|P|PAUSED|FINISHED|AFTER_ET|AFTER_PEN|CANCELLED|ABANDONED|POSTPONED)$/u.test(status)
  ) {
    return true;
  }

  const kickoff = Date.parse(match?.date ?? "");
  return !Number.isFinite(kickoff) || kickoff <= now;
}

export function getPendingModels(simulations = {}) {
  return MODEL_VERSIONS.filter(
    version => !simulations?.[version]
  );
}

export function mergeSimulationHistory(
  prematch,
  additions,
  inputCapture
) {
  const previousSimulations =
    prematch?.simulations &&
    typeof prematch.simulations === "object"
      ? prematch.simulations
      : {};
  const simulations = { ...previousSimulations };
  const legacySimulation = prematch?.simulation;
  const hasLegacySimulation =
    prematch != null &&
    Object.prototype.hasOwnProperty.call(prematch, "simulation");
  let changed = false;

  if (
    legacySimulation?.version &&
    !simulations[legacySimulation.version]
  ) {
    simulations[legacySimulation.version] = legacySimulation;
    changed = true;
  }

  const addedVersions = [];

  for (const [version, prediction] of Object.entries(additions)) {
    if (!simulations[version]) {
      simulations[version] = prediction;
      addedVersions.push(version);
      changed = true;
    }
  }

  const previousCaptures =
    prematch?.predictionInputCaptures &&
    typeof prematch.predictionInputCaptures === "object"
      ? prematch.predictionInputCaptures
      : {};
  const predictionInputCaptures = { ...previousCaptures };

  if (
    inputCapture &&
    addedVersions.length > 0 &&
    !predictionInputCaptures[inputCapture.id]
  ) {
    predictionInputCaptures[inputCapture.id] = inputCapture;
    changed = true;
  }

  return {
    changed,
    prematch: {
      ...prematch,
      ...(!hasLegacySimulation && simulations["simulation-v1.2"]
        ? { simulation: simulations["simulation-v1.2"] }
        : {}),
      simulations,
      ...(Object.keys(predictionInputCaptures).length > 0
        ? { predictionInputCaptures }
        : {}),
    },
    addedVersions,
  };
}

export async function persistAnalysisSnapshot({
  db,
  preview,
  changed,
  existing,
  prematch,
  insertPayload,
}) {
  if (preview || !changed) {
    return {
      written: false,
      action: preview ? "preview" : "unchanged",
    };
  }

  const request = existing
    ? db
        .from("analisis_historial")
        .update({ prematch })
        .eq("id", existing.id)
    : db
        .from("analisis_historial")
        .insert(insertPayload);

  const { error } = await request;
  if (error) {
    throw error;
  }

  return {
    written: true,
    action: existing ? "updated" : "inserted",
  };
}

export function isValidatedRecord(record) {
  const validation = record?.validacion;
  const validationStatus = typeof validation === "string"
    ? validation.toLowerCase()
    : String(validation?.status ?? validation?.estado ?? "").toLowerCase();

  return record?.resultado_real != null ||
    record?.validado_at != null ||
    validation === true ||
    ["validated", "validado", "approved", "aprobado"].includes(validationStatus);
}