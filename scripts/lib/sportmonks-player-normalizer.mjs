function toNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}

function toInteger(value) {
  const number = toNumber(value);

  if (number === null) {
    return null;
  }

  return Math.round(number);
}

function toBoolean(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value === 1 || value === "1" || value === "true") {
    return true;
  }

  if (value === 0 || value === "0" || value === "false") {
    return false;
  }

  return null;
}

/*
 * Sportmonks a veces puede devolver nombres equivalentes
 * ligeramente distintos según la métrica.
 *
 * Importante:
 * - 0 se conserva como 0.
 * - si no existe información, devolvemos null.
 * - nunca inventamos un 0 para una estadística ausente.
 */
function firstNumber(stats, keys) {
  for (const key of keys) {
    if (
      Object.prototype.hasOwnProperty.call(stats, key)
    ) {
      const value = toNumber(stats[key]);

      if (value !== null) {
        return value;
      }
    }
  }

  return null;
}

function firstInteger(stats, keys) {
  const value = firstNumber(stats, keys);

  if (value === null) {
    return null;
  }

  return Math.round(value);
}

/**
 * Convierte el diccionario de estadísticas de Sportmonks
 * al formato que utiliza nuestra tabla
 * estadisticas_jugador_partido.
 */
export function normalizeSportmonksPlayerStats(
  rawStats = {}
) {
  const stats =
    rawStats &&
    typeof rawStats === "object" &&
    !Array.isArray(rawStats)
      ? rawStats
      : {};

  return {
    // =====================================================
    // PARTICIPACIÓN
    // =====================================================

    minutos:
      firstInteger(
        stats,
        ["minutes-played"]
      ),

    rating:
      firstNumber(
        stats,
        ["rating"]
      ),

    // =====================================================
    // OFENSIVO
    // =====================================================

    goles:
      firstInteger(
        stats,
        ["goals"]
      ),

    asistencias:
      firstInteger(
        stats,
        ["assists"]
      ),

    tiros:
      firstInteger(
        stats,
        ["shots-total"]
      ),

    tiros_arco:
      firstInteger(
        stats,
        ["shots-on-target"]
      ),

    tiros_fuera:
      firstInteger(
        stats,
        ["shots-off-target"]
      ),

    /*
     * Hemos visto tanto shots-blocked como blocked-shots.
     * Conservamos compatibilidad con ambos nombres.
     */
    tiros_bloqueados:
      firstInteger(
        stats,
        [
          "shots-blocked",
          "blocked-shots",
        ]
      ),

    grandes_ocasiones_creadas:
      firstInteger(
        stats,
        ["big-chances-created"]
      ),

    grandes_ocasiones_falladas:
      firstInteger(
        stats,
        ["big-chances-missed"]
      ),

    ocasiones_creadas:
      firstInteger(
        stats,
        ["chances-created"]
      ),

    pases_clave:
      firstInteger(
        stats,
        ["key-passes"]
      ),

    offsides:
      firstInteger(
        stats,
        ["offsides"]
      ),

    remates_palo:
      firstInteger(
        stats,
        ["hit-woodwork"]
      ),

    // =====================================================
    // PASES
    // =====================================================

    pases:
      firstInteger(
        stats,
        ["passes"]
      ),

    pases_correctos:
      firstInteger(
        stats,
        ["accurate-passes"]
      ),

    precision_pases:
      firstNumber(
        stats,
        [
          "accurate-passes-percentage",
        ]
      ),

    pases_ultimo_tercio:
      firstInteger(
        stats,
        ["passes-in-final-third"]
      ),

    pases_atras:
      firstInteger(
        stats,
        ["backward-passes"]
      ),

    balones_largos:
      firstInteger(
        stats,
        ["long-balls"]
      ),

    balones_largos_correctos:
      firstInteger(
        stats,
        ["long-balls-won"]
      ),

    // =====================================================
    // CENTROS
    // =====================================================

    centros:
      firstInteger(
        stats,
        ["total-crosses"]
      ),

    centros_correctos:
      firstInteger(
        stats,
        ["accurate-crosses"]
      ),

    precision_centros:
      firstNumber(
        stats,
        [
          "successful-crosses-percentage",
        ]
      ),

    // =====================================================
    // POSESIÓN
    // =====================================================

    toques:
      firstInteger(
        stats,
        ["touches"]
      ),

    posesion_perdida:
      firstInteger(
        stats,
        ["possession-lost"]
      ),

    desposeido:
      firstInteger(
        stats,
        ["dispossessed"]
      ),

    // =====================================================
    // REGATE
    // =====================================================

    intentos_regate:
      firstInteger(
        stats,
        ["dribble-attempts"]
      ),

    regates_exitosos:
      firstInteger(
        stats,
        ["successful-dribbles"]
      ),

    superado_regate:
      firstInteger(
        stats,
        ["dribbled-past"]
      ),

    // =====================================================
    // DUELOS
    // =====================================================

    duelos:
      firstInteger(
        stats,
        ["total-duels"]
      ),

    duelos_ganados:
      firstInteger(
        stats,
        ["duels-won"]
      ),

    duelos_perdidos:
      firstInteger(
        stats,
        ["duels-lost"]
      ),

    duelos_aereos:
      firstInteger(
        stats,
        ["aerials"]
      ),

    /*
     * Sportmonks devuelve "aeriels" en algunos campos.
     * Aunque esté escrito distinto, respetamos el nombre
     * real que estamos recibiendo.
     */
    duelos_aereos_ganados:
      firstInteger(
        stats,
        [
          "aeriels-won",
          "aerials-won",
        ]
      ),

    duelos_aereos_perdidos:
      firstInteger(
        stats,
        [
          "aeriels-lost",
          "aerials-lost",
        ]
      ),

    // =====================================================
    // DEFENSA
    // =====================================================

    tackles:
      firstInteger(
        stats,
        ["tackles"]
      ),

    tackles_ganados:
      firstInteger(
        stats,
        ["tackles-won"]
      ),

    intercepciones:
      firstInteger(
        stats,
        ["interceptions"]
      ),

    recuperaciones:
      firstInteger(
        stats,
        ["ball-recovery"]
      ),

    despejes:
      firstInteger(
        stats,
        ["clearances"]
      ),

    // =====================================================
    // FALTAS / DISCIPLINA
    // =====================================================

    faltas:
      firstInteger(
        stats,
        ["fouls"]
      ),

    faltas_recibidas:
      firstInteger(
        stats,
        ["fouls-drawn"]
      ),

    amarillas:
      firstInteger(
        stats,
        [
          "yellowcards",
          "yellow-cards",
        ]
      ),

    rojas:
      firstInteger(
        stats,
        [
          "redcards",
          "red-cards",
        ]
      ),

    // =====================================================
    // ERRORES
    // =====================================================

    errores_tiro:
      firstInteger(
        stats,
        ["error-lead-to-shot"]
      ),

    errores_gol:
      firstInteger(
        stats,
        ["error-lead-to-goal"]
      ),

    // =====================================================
    // PORTEROS
    // =====================================================

    atajadas:
      firstInteger(
        stats,
        ["saves"]
      ),

    atajadas_area:
      firstInteger(
        stats,
        ["saves-insidebox"]
      ),

    goles_recibidos:
  firstInteger(
    stats,
    [
      "goalkeeper-goals-conceded",
    ]
  ),

    // =====================================================
    // OTROS
    // =====================================================

    capitan:
      toBoolean(
        stats.captain
      ),

    /*
     * Siempre conservamos el JSON original completo.
     * Si más adelante necesitamos una métrica que hoy
     * no normalizamos, no perdemos información.
     */
    raw_stats: {
      ...stats,
    },
  };
}

/**
 * Utilidad para saber cuántas métricas normalizadas
 * reales tiene un jugador.
 *
 * raw_stats no cuenta.
 */
export function countAvailablePlayerStats(
  normalized
) {
  if (
    !normalized ||
    typeof normalized !== "object"
  ) {
    return 0;
  }

  return Object.entries(normalized)
    .filter(
      ([key, value]) =>
        key !== "raw_stats" &&
        value !== null &&
        value !== undefined
    )
    .length;
}