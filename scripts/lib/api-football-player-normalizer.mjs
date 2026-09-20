function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const cleaned =
    typeof value === "string"
      ? value
          .replace("%", "")
          .trim()
      : value;

  const number =
    Number(cleaned);

  return Number.isFinite(number)
    ? number
    : null;
}

function toInteger(value) {
  const number =
    toNumber(value);

  if (number === null) {
    return null;
  }

  return Math.round(number);
}

function toBoolean(value) {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  if (
    typeof value ===
    "boolean"
  ) {
    return value;
  }

  if (
    value === 1 ||
    value === "1" ||
    value === "true"
  ) {
    return true;
  }

  if (
    value === 0 ||
    value === "0" ||
    value === "false"
  ) {
    return false;
  }

  return null;
}

function round(
  value,
  decimals = 2
) {
  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return null;
  }

  const factor =
    10 ** decimals;

  return (
    Math.round(
      value * factor
    ) / factor
  );
}

function difference(
  total,
  won
) {
  if (
    total === null ||
    won === null
  ) {
    return null;
  }

  const value =
    total - won;

  /*
   * Si la fuente entrega datos
   * contradictorios no inventamos
   * un valor.
   */
  if (value < 0) {
    return null;
  }

  return value;
}

// =========================================================
// API-FOOTBALL · PASSES.ACCURACY
// =========================================================

/*
 * En las respuestas que estamos obteniendo:
 *
 * passes.total = 13
 * passes.accuracy = "11"
 *
 * Eso representa 11 pases correctos,
 * NO 11%.
 *
 * Pero dejamos compatibilidad por si
 * API-Football devuelve en algún caso
 * algo como "84%".
 */
function normalizePassing(
  passes = {}
) {
  const total =
    toInteger(
      passes?.total
    );

  const rawAccuracy =
    passes?.accuracy;

  if (
    rawAccuracy === null ||
    rawAccuracy === undefined ||
    rawAccuracy === ""
  ) {
    return {
      total,
      correct: null,
      percentage: null,
    };
  }

  const numericAccuracy =
    toNumber(
      rawAccuracy
    );

  if (
    numericAccuracy === null
  ) {
    return {
      total,
      correct: null,
      percentage: null,
    };
  }

  const hasPercentSymbol =
    typeof rawAccuracy ===
      "string" &&
    rawAccuracy.includes("%");

  // -------------------------------------------------------
  // FORMATO PORCENTAJE
  // Ejemplo: "84%"
  // -------------------------------------------------------

  if (
    hasPercentSymbol
  ) {
    const percentage =
      numericAccuracy;

    const correct =
      total !== null &&
      total > 0
        ? Math.round(
            total *
              (
                percentage /
                100
              )
          )
        : null;

    return {
      total,
      correct,
      percentage:
        round(
          percentage
        ),
    };
  }

  // -------------------------------------------------------
  // FORMATO ACTUAL OBSERVADO
  // total=13 / accuracy="11"
  // -------------------------------------------------------

  if (
    total !== null &&
    numericAccuracy <= total
  ) {
    const correct =
      Math.round(
        numericAccuracy
      );

    const percentage =
      total > 0
        ? round(
            (
              correct /
              total
            ) * 100
          )
        : null;

    return {
      total,
      correct,
      percentage,
    };
  }

  // -------------------------------------------------------
  // FALLBACK:
  // si accuracy > total pero <=100,
  // lo interpretamos como porcentaje.
  // -------------------------------------------------------

  if (
    numericAccuracy >= 0 &&
    numericAccuracy <= 100
  ) {
    const percentage =
      numericAccuracy;

    const correct =
      total !== null &&
      total > 0
        ? Math.round(
            total *
              (
                percentage /
                100
              )
          )
        : null;

    return {
      total,
      correct,
      percentage:
        round(
          percentage
        ),
    };
  }

  return {
    total,
    correct: null,
    percentage: null,
  };
}

// =========================================================
// EXTRAER BLOQUE ESTADÍSTICO
// =========================================================

/*
 * Podemos pasar:
 *
 * normalizeApiFootballPlayerStats(item.statistics[0])
 *
 * o directamente:
 *
 * normalizeApiFootballPlayerStats(item)
 *
 * si item contiene statistics[].
 */
function extractStats(
  raw
) {
  if (
    !raw ||
    typeof raw !==
      "object" ||
    Array.isArray(raw)
  ) {
    return {};
  }

  if (
    Array.isArray(
      raw.statistics
    )
  ) {
    return (
      raw.statistics[0] ??
      {}
    );
  }

  return raw;
}

// =========================================================
// NORMALIZADOR
// =========================================================

/**
 * Convierte estadísticas individuales
 * de API-Football al mismo formato usado
 * por estadisticas_jugador_partido.
 *
 * Principios:
 *
 * - 0 real se conserva como 0.
 * - ausencia de dato = null.
 * - jugadores con 0 minutos NO reciben
 *   falsos ceros estadísticos.
 * - raw_stats siempre conserva la respuesta.
 */
export function normalizeApiFootballPlayerStats(
  rawStats = {}
) {
  const stats =
    extractStats(
      rawStats
    );

  const games =
    stats?.games ?? {};

  const shots =
    stats?.shots ?? {};

  const goals =
    stats?.goals ?? {};

  const passes =
    stats?.passes ?? {};

  const tackles =
    stats?.tackles ?? {};

  const duels =
    stats?.duels ?? {};

  const dribbles =
    stats?.dribbles ?? {};

  const fouls =
    stats?.fouls ?? {};

  const cards =
    stats?.cards ?? {};

  const minutes =
    toInteger(
      games?.minutes
    );

  /*
   * API-Football devuelve jugadores
   * del banco con:
   *
   * minutes: 0
   * shots: 0
   * passes: 0
   * duels: 0
   * ...
   *
   * Esos ceros NO significan que el
   * jugador disputó el partido y tuvo
   * cero acciones.
   *
   * Por eso mantenemos minutos=0 pero
   * el resto de métricas queda null.
   */
  const didNotPlay =
    minutes === 0;

  const passing =
    normalizePassing(
      passes
    );

  const duelTotal =
    didNotPlay
      ? null
      : toInteger(
          duels?.total
        );

  const duelWon =
    didNotPlay
      ? null
      : toInteger(
          duels?.won
        );

  const position =
    String(
      games?.position ??
      ""
    )
      .trim()
      .toUpperCase();

  const isGoalkeeper =
    position === "G";

  function playedInteger(
    value
  ) {
    if (didNotPlay) {
      return null;
    }

    return toInteger(
      value
    );
  }

  function playedNumber(
    value
  ) {
    if (didNotPlay) {
      return null;
    }

    return toNumber(
      value
    );
  }

  return {
    // =====================================================
    // PARTICIPACIÓN
    // =====================================================

    minutos:
      minutes,

    /*
     * API-Football usa rating "0"
     * para jugadores sin minutos.
     * No lo tratamos como un rating
     * real.
     */
    rating:
      didNotPlay
        ? null
        : toNumber(
            games?.rating
          ),

    // =====================================================
    // OFENSIVO
    // =====================================================

    goles:
      playedInteger(
        goals?.total
      ),

    asistencias:
      playedInteger(
        goals?.assists
      ),

    tiros:
      playedInteger(
        shots?.total
      ),

    tiros_arco:
      playedInteger(
        shots?.on
      ),

    /*
     * API-Football no entrega
     * shots-off-target directamente
     * en este endpoint.
     *
     * Podríamos calcular:
     * total - on
     *
     * pero eso incluiría tiros
     * bloqueados, así que NO lo
     * hacemos.
     */
    tiros_fuera:
      null,

    tiros_bloqueados:
      null,

    grandes_ocasiones_creadas:
      null,

    grandes_ocasiones_falladas:
      null,

    ocasiones_creadas:
      null,

    pases_clave:
      playedInteger(
        passes?.key
      ),

    offsides:
      playedInteger(
        stats?.offsides
      ),

    remates_palo:
      null,

    // =====================================================
    // PASES
    // =====================================================

    pases:
      didNotPlay
        ? null
        : passing.total,

    pases_correctos:
      didNotPlay
        ? null
        : passing.correct,

    precision_pases:
      didNotPlay
        ? null
        : passing.percentage,

    pases_ultimo_tercio:
      null,

    pases_atras:
      null,

    balones_largos:
      null,

    balones_largos_correctos:
      null,

    // =====================================================
    // CENTROS
    // =====================================================

    centros:
      null,

    centros_correctos:
      null,

    precision_centros:
      null,

    // =====================================================
    // POSESIÓN
    // =====================================================

    toques:
      null,

    posesion_perdida:
      null,

    desposeido:
      null,

    // =====================================================
    // REGATE
    // =====================================================

    intentos_regate:
      playedInteger(
        dribbles?.attempts
      ),

    regates_exitosos:
      playedInteger(
        dribbles?.success
      ),

    /*
     * dribbles.past indica cuántas
     * veces el jugador fue superado
     * mediante regate.
     */
    superado_regate:
      playedInteger(
        dribbles?.past
      ),

    // =====================================================
    // DUELOS
    // =====================================================

    duelos:
      duelTotal,

    duelos_ganados:
      duelWon,

    duelos_perdidos:
      didNotPlay
        ? null
        : difference(
            duelTotal,
            duelWon
          ),

    /*
     * El endpoint fixture/player
     * utilizado no separa duelos
     * aéreos.
     */
    duelos_aereos:
      null,

    duelos_aereos_ganados:
      null,

    duelos_aereos_perdidos:
      null,

    // =====================================================
    // DEFENSA
    // =====================================================

    tackles:
      playedInteger(
        tackles?.total
      ),

    /*
     * tackles.total no significa
     * tackles ganados, así que
     * dejamos este campo como null.
     */
    tackles_ganados:
      null,

    intercepciones:
      playedInteger(
        tackles?.interceptions
      ),

    recuperaciones:
      null,

    despejes:
      null,

    // =====================================================
    // FALTAS / DISCIPLINA
    // =====================================================

    faltas:
      playedInteger(
        fouls?.committed
      ),

    faltas_recibidas:
      playedInteger(
        fouls?.drawn
      ),

    amarillas:
      playedInteger(
        cards?.yellow
      ),

    rojas:
      playedInteger(
        cards?.red
      ),

    // =====================================================
    // ERRORES
    // =====================================================

    errores_tiro:
      null,

    errores_gol:
      null,

    // =====================================================
    // PORTEROS
    // =====================================================

    /*
     * Solo consideramos estas
     * estadísticas conocidas si
     * API-Football identifica al
     * jugador como portero.
     */
    atajadas:
      didNotPlay ||
      !isGoalkeeper
        ? null
        : toInteger(
            goals?.saves
          ),

    atajadas_area:
      null,

    goles_recibidos:
      didNotPlay ||
      !isGoalkeeper
        ? null
        : toInteger(
            goals?.conceded
          ),

    // =====================================================
    // OTROS
    // =====================================================

    capitan:
      toBoolean(
        games?.captain
      ),

    /*
     * Conservamos TODO el bloque
     * original para poder ampliar
     * métricas en el futuro.
     */
    raw_stats: {
      ...stats,
    },
  };
}

// =========================================================
// COUNT AVAILABLE
// =========================================================

/**
 * Misma utilidad que usamos con
 * Sportmonks.
 *
 * raw_stats no cuenta como métrica.
 */
export function countAvailablePlayerStats(
  normalized
) {
  if (
    !normalized ||
    typeof normalized !==
      "object"
  ) {
    return 0;
  }

  return Object.entries(
    normalized
  )
    .filter(
      ([key, value]) =>
        key !==
          "raw_stats" &&
        value !== null &&
        value !==
          undefined
    )
    .length;
}