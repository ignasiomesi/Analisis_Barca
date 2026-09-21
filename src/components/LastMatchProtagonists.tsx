import type {
  getLiveTacticalAnalysis,
} from "@/lib/tactics/live-matchup-analysis";

// =========================================================
// TIPOS
// =========================================================

type TacticalAnalysis =
  Awaited<
    ReturnType<
      typeof getLiveTacticalAnalysis
    >
  >;

type TacticalTeam =
  TacticalAnalysis["teamA"];

type PlayerRecord =
  TacticalTeam[
    "records"
  ][number];

type LastMatchInfo = {
  opponentName:
    string;

  date:
    string;

  competition:
    string;
} | null;

type Props = {
  team:
    TacticalTeam;

  lastMatch:
    LastMatchInfo;
};

type CardTone =
  | "blue"
  | "violet"
  | "emerald";

type Protagonist = {
  playerId:
    string;

  name:
    string;

  position:
    string;

  rating:
    number | null;

  score:
    number;

  reasons:
    string[];

  tone:
    CardTone;

  rank:
    number;
};

// =========================================================
// HELPERS
// =========================================================

function finite(
  value:
    unknown
): value is number {
  return (
    typeof value ===
      "number" &&
    Number.isFinite(
      value
    )
  );
}

function value(
  input:
    number | null
) {
  return finite(
    input
  )
    ? input
    : 0;
}

function formatNumber(
  input:
    number | null,
  digits =
    1
) {
  if (
    input ===
    null ||
    !Number.isFinite(
      input
    )
  ) {
    return "N/D";
  }

  return Number(
    input.toFixed(
      digits
    )
  ).toString();
}

function normalizeText(
  input:
    string |
    null |
    undefined
) {
  return String(
    input ?? ""
  )
    .normalize(
      "NFD"
    )
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .trim()
    .toLowerCase();
}

// =========================================================
// POSICIÓN
// =========================================================

function positionLabel(
  position:
    string | null
) {
  const normalized =
    normalizeText(
      position
    );

  if (
    normalized.includes(
      "goalkeeper"
    )
  ) {
    return "Portero";
  }

  if (
    normalized.includes(
      "defender"
    )
  ) {
    return "Defensa";
  }

  if (
    normalized.includes(
      "midfielder"
    )
  ) {
    return "Mediocampista";
  }

  if (
    normalized.includes(
      "attacker"
    )
  ) {
    return "Delantero";
  }

  return (
    position ??
    "Posición no disponible"
  );
}

// =========================================================
// SCORE DE IMPACTO
// =========================================================

function impactScore(
  record:
    PlayerRecord
) {
  const s =
    record.stats;

  /*
   * El rating oficial es la referencia
   * principal cuando existe.
   *
   * Las acciones del partido funcionan
   * como refuerzo y también permiten
   * ordenar jugadores sin rating.
   *
   * Este score es únicamente interno.
   * NO se muestra en pantalla.
   */
  let score =
    value(
      s.rating
    ) *
      10;

  // -------------------------------------------------------
  // IMPACTO DIRECTO
  // -------------------------------------------------------

  score +=
    value(
      s.goles
    ) *
    12;

  score +=
    value(
      s.asistencias
    ) *
    9;

  // -------------------------------------------------------
  // ATAQUE / CREACIÓN
  // -------------------------------------------------------

  score +=
    value(
      s.tiros_arco
    ) *
    1.5;

  score +=
    value(
      s.pases_clave
    ) *
    1.4;

  score +=
    value(
      s.ocasiones_creadas
    ) *
    1.2;

  score +=
    value(
      s.grandes_ocasiones_creadas
    ) *
    2;

  score +=
    value(
      s.regates_exitosos
    ) *
    0.8;

  // -------------------------------------------------------
  // DEFENSA
  // -------------------------------------------------------

  score +=
    value(
      s.duelos_ganados
    ) *
    0.4;

  score +=
    value(
      s.tackles_ganados
    ) *
    0.8;

  score +=
    value(
      s.intercepciones
    ) *
    0.8;

  score +=
    value(
      s.recuperaciones
    ) *
    0.3;

  score +=
    value(
      s.despejes
    ) *
    0.25;

  // -------------------------------------------------------
  // PORTERO
  // -------------------------------------------------------

  score +=
    value(
      s.atajadas
    ) *
    0.8;

  // -------------------------------------------------------
  // PENALIZACIONES
  // -------------------------------------------------------

  score -=
    value(
      s.rojas
    ) *
    5;

  score -=
    value(
      s.errores_gol
    ) *
    5;

  score -=
    value(
      s.errores_tiro
    ) *
    2;

  return score;
}

// =========================================================
// RAZONES
// =========================================================

function buildReasons(
  record:
    PlayerRecord
) {
  const s =
    record.stats;

  const reasons:
    {
      priority:
        number;

      text:
        string;
    }[] =
    [];

  // =======================================================
  // GOLES
  // =======================================================

  if (
    value(
      s.goles
    ) >
    0
  ) {
    reasons.push({
      priority:
        100,

      text:
        value(
          s.goles
        ) ===
        1
          ? "Marcó 1 gol."
          : `Marcó ${value(
              s.goles
            )} goles.`,
    });
  }

  // =======================================================
  // ASISTENCIAS
  // =======================================================

  if (
    value(
      s.asistencias
    ) >
    0
  ) {
    reasons.push({
      priority:
        95,

      text:
        value(
          s.asistencias
        ) ===
        1
          ? "Registró 1 asistencia."
          : `Registró ${value(
              s.asistencias
            )} asistencias.`,
    });
  }

  // =======================================================
  // RATING
  // =======================================================

  if (
    finite(
      s.rating
    )
  ) {
    reasons.push({
      priority:
        85,

      text:
        `Rating del partido: ${formatNumber(
          s.rating
        )}.`,
    });
  }

  // =======================================================
  // TIROS
  // =======================================================

  if (
    value(
      s.tiros_arco
    ) >
    0
  ) {
    const shots =
      value(
        s.tiros
      );

    reasons.push({
      priority:
        80,

      text:
        shots >
        0
          ? `${value(
              s.tiros_arco
            )} de ${shots} tiros fueron al arco.`
          : `${value(
              s.tiros_arco
            )} tiros al arco.`,
    });
  }

  // =======================================================
  // CREACIÓN
  // =======================================================

  if (
    value(
      s.pases_clave
    ) >
    0
  ) {
    reasons.push({
      priority:
        76,

      text:
        value(
          s.pases_clave
        ) ===
        1
          ? "Generó 1 pase clave."
          : `Generó ${value(
              s.pases_clave
            )} pases clave.`,
    });
  }

  if (
    value(
      s.grandes_ocasiones_creadas
    ) >
    0
  ) {
    reasons.push({
      priority:
        78,

      text:
        value(
          s.grandes_ocasiones_creadas
        ) ===
        1
          ? "Creó 1 gran ocasión."
          : `Creó ${value(
              s.grandes_ocasiones_creadas
            )} grandes ocasiones.`,
    });
  }

  if (
    value(
      s.ocasiones_creadas
    ) >
    0
  ) {
    reasons.push({
      priority:
        72,

      text:
        value(
          s.ocasiones_creadas
        ) ===
        1
          ? "Creó 1 ocasión."
          : `Creó ${value(
              s.ocasiones_creadas
            )} ocasiones.`,
    });
  }

  // =======================================================
  // REGATE
  // =======================================================

  if (
    value(
      s.regates_exitosos
    ) >=
    2
  ) {
    reasons.push({
      priority:
        65,

      text:
        `Completó ${value(
          s.regates_exitosos
        )} regates.`,
    });
  }

  // =======================================================
  // DUELOS
  // =======================================================

  if (
    value(
      s.duelos_ganados
    ) >=
    3
  ) {
    const total =
      value(
        s.duelos
      );

    reasons.push({
      priority:
        64,

      text:
        total >
        0
          ? `Ganó ${value(
              s.duelos_ganados
            )} de ${total} duelos.`
          : `Ganó ${value(
              s.duelos_ganados
            )} duelos.`,
    });
  }

  // =======================================================
  // RECUPERACIONES
  // =======================================================

  if (
    value(
      s.recuperaciones
    ) >=
    3
  ) {
    reasons.push({
      priority:
        63,

      text:
        `Registró ${value(
          s.recuperaciones
        )} recuperaciones.`,
    });
  }

  // =======================================================
  // TACKLES
  // =======================================================

  if (
    value(
      s.tackles_ganados
    ) >=
    2
  ) {
    reasons.push({
      priority:
        62,

      text:
        `Ganó ${value(
          s.tackles_ganados
        )} tackles.`,
    });
  }

  // =======================================================
  // INTERCEPCIONES
  // =======================================================

  if (
    value(
      s.intercepciones
    ) >=
    2
  ) {
    reasons.push({
      priority:
        61,

      text:
        `Realizó ${value(
          s.intercepciones
        )} intercepciones.`,
    });
  }

  // =======================================================
  // DESPEJES
  // =======================================================

  if (
    value(
      s.despejes
    ) >=
    3
  ) {
    reasons.push({
      priority:
        58,

      text:
        `Realizó ${value(
          s.despejes
        )} despejes.`,
    });
  }

  // =======================================================
  // ATAJADAS
  // =======================================================

  if (
    value(
      s.atajadas
    ) >=
    2
  ) {
    reasons.push({
      priority:
        75,

      text:
        `Realizó ${value(
          s.atajadas
        )} atajadas.`,
    });
  }

  // =======================================================
  // PRECISIÓN DE PASE
  // =======================================================

  if (
    finite(
      s.precision_pases
    ) &&
    value(
      s.pases
    ) >=
    20 &&
    s.precision_pases >=
    85
  ) {
    reasons.push({
      priority:
        50,

      text:
        `${formatNumber(
          s.precision_pases,
          0
        )}% de precisión en ${value(
          s.pases
        )} pases.`,
    });
  }

  return reasons
    .sort(
      (
        a,
        b
      ) =>
        b.priority -
        a.priority
    )
    .slice(
      0,
      3
    )
    .map(
      item =>
        item.text
    );
}

// =========================================================
// ÚLTIMO FIXTURE
// =========================================================

function latestFixtureRecords(
  team:
    TacticalTeam,
  lastMatch:
    LastMatchInfo
) {
  if (
    team.records.length ===
    0
  ) {
    return [];
  }

  /*
   * Primero intentamos encontrar el fixture
   * cuya fecha coincide con el último partido
   * detectado por Statistical Engine.
   */
  if (
    lastMatch
  ) {
    const exact =
      team.records.filter(
        record =>
          record.date ===
          lastMatch.date
      );

    if (
      exact.length >
      0
    ) {
      return exact;
    }

    /*
     * Fallback por día, por si una fuente
     * conserva distintos formatos horarios.
     */
    const targetDay =
      String(
        lastMatch.date
      ).slice(
        0,
        10
      );

    const sameDay =
      team.records.filter(
        record =>
          String(
            record.date
          ).slice(
            0,
            10
          ) ===
          targetDay
      );

    if (
      sameDay.length >
      0
    ) {
      return sameDay;
    }
  }

  /*
   * Si por cualquier motivo la fecha no coincide,
   * detectamos el fixture más reciente directamente
   * desde los Player Records.
   */
  const valid =
    team.records
      .map(
        record => ({
          record,

          time:
            new Date(
              record.date
            ).getTime(),
        })
      )
      .filter(
        item =>
          Number.isFinite(
            item.time
          )
      )
      .sort(
        (
          a,
          b
        ) =>
          b.time -
          a.time
      );

  const latest =
    valid[0];

  if (!latest) {
    return [];
  }

  return team.records.filter(
    record =>
      record.fixtureId ===
      latest
        .record
        .fixtureId
  );
}

// =========================================================
// TOP 3
// =========================================================

function buildTopThree(
  records:
    PlayerRecord[]
) {
  const tones:
    CardTone[] = [
      "blue",
      "violet",
      "emerald",
    ];

  return records
    /*
     * Evitamos registros completamente vacíos.
     */
    .filter(
      record =>
        record.minutes !==
          null ||
        record.stats.rating !==
          null
    )
    .map(
      record => ({
        record,

        score:
          impactScore(
            record
          ),
      })
    )
    .sort(
      (
        a,
        b
      ) => {
        /*
         * Rating real como primer criterio
         * cuando ambos jugadores lo tienen.
         */
        const ratingA =
          a.record
            .stats
            .rating;

        const ratingB =
          b.record
            .stats
            .rating;

        if (
          ratingA !==
            null &&
          ratingB !==
            null &&
          ratingA !==
          ratingB
        ) {
          return (
            ratingB -
            ratingA
          );
        }

        /*
         * Después utilizamos el impacto
         * estadístico del propio encuentro.
         */
        return (
          b.score -
          a.score
        );
      }
    )
    .slice(
      0,
      3
    )
    .map(
      (
        item,
        index
      ): Protagonist => {
        const record =
          item.record;

        return {
          playerId:
            record.playerId,

          name:
            record.playerName,

          position:
            positionLabel(
              record.position
            ),

          rating:
            record
              .stats
              .rating,

          score:
            item.score,

          reasons:
            buildReasons(
              record
            ),

          tone:
            tones[
              index
            ] ??
            "blue",

          rank:
            index +
            1,
        };
      }
    );
}

// =========================================================
// CARD
// =========================================================

function ProtagonistCard({
  protagonist,
}: {
  protagonist:
    Protagonist;
}) {
  const styles = {
    blue: {
      border:
        "border-blue-200",

      background:
        "bg-blue-50",

      eyebrow:
        "text-blue-700",

      badge:
        "bg-blue-600 text-white",
    },

    violet: {
      border:
        "border-violet-200",

      background:
        "bg-violet-50",

      eyebrow:
        "text-violet-700",

      badge:
        "bg-violet-600 text-white",
    },

    emerald: {
      border:
        "border-emerald-200",

      background:
        "bg-emerald-50",

      eyebrow:
        "text-emerald-700",

      badge:
        "bg-emerald-600 text-white",
    },
  } as const;

  const style =
    styles[
      protagonist.tone
    ];

  return (
    <article
      className={`rounded-3xl border ${style.border} ${style.background} p-5 shadow-sm`}
    >

      <div className="flex items-start justify-between gap-4">

        <div>

          <p
            className={`text-xs font-black uppercase tracking-[0.18em] ${style.eyebrow}`}
          >
            Protagonista #
            {protagonist.rank}
          </p>

          <h4 className="mt-2 text-xl font-black text-slate-950">
            {protagonist.name}
          </h4>

          <p className="mt-1 text-sm font-semibold text-slate-600">
            {protagonist.position}
          </p>

        </div>

        <div
          className={`rounded-2xl px-3 py-2 text-center ${style.badge}`}
        >

          <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
            Rating
          </p>

          <p className="mt-0.5 text-lg font-black">
            {formatNumber(
              protagonist.rating
            )}
          </p>

        </div>

      </div>

      <div className="mt-5 rounded-2xl bg-white/80 p-4">

        <p className="text-xs font-black uppercase tracking-wider text-slate-500">
          ¿Por qué destacó?
        </p>

        {protagonist.reasons.length >
        0 ? (

          <div className="mt-3 space-y-2">

            {protagonist.reasons.map(
              (
                reason,
                index
              ) => (
                <div
                  key={
                    `${protagonist.playerId}-${index}`
                  }
                  className="flex gap-2 text-sm leading-5 text-slate-700"
                >

                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />

                  <span>
                    {reason}
                  </span>

                </div>
              )
            )}

          </div>

        ) : (

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Fue uno de los jugadores con mayor impacto
            estadístico disponible en el encuentro.
          </p>

        )}

      </div>

    </article>
  );
}

// =========================================================
// COMPONENTE
// =========================================================

export function LastMatchProtagonists({
  team,
  lastMatch,
}: Props) {
  const records =
    latestFixtureRecords(
      team,
      lastMatch
    );

  const protagonists =
    buildTopThree(
      records
    );

  if (
    protagonists.length ===
    0
  ) {
    return null;
  }

  return (
    <section className="mb-10">

      {/* ===================================================
          HEADER
      =================================================== */}

      <div className="mb-5">

        <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-700">
          Último partido · protagonistas
        </p>

        <h3 className="mt-2 text-2xl font-black text-slate-950">
          3 protagonistas del último encuentro
        </h3>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Selección automática construida exclusivamente con
          las estadísticas individuales registradas en el
          último partido de Barcelona.
        </p>

        {lastMatch ? (

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">

            <span className="font-semibold text-slate-700">
              {team.name}
            </span>

            <span>
              vs
            </span>

            <span className="font-semibold text-slate-700">
              {
                lastMatch
                  .opponentName
              }
            </span>

            <span>
              ·
            </span>

            <span>
              {
                lastMatch
                  .competition
              }
            </span>

            <span>
              ·
            </span>

            <span>
              {new Date(
                lastMatch.date
              ).toLocaleDateString(
                "es-CL",
                {
                  day:
                    "2-digit",

                  month:
                    "short",

                  year:
                    "numeric",

                  timeZone:
                    "America/Santiago",
                }
              )}
            </span>

          </div>

        ) : null}

      </div>

      {/* ===================================================
          CARDS
      =================================================== */}

      <div className="grid gap-5 lg:grid-cols-3">

        {protagonists.map(
          protagonist => (
            <ProtagonistCard
              key={
                protagonist
                  .playerId
              }
              protagonist={
                protagonist
              }
            />
          )
        )}

      </div>

      {/* ===================================================
          METODOLOGÍA
      =================================================== */}

      <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">

        <p className="text-xs leading-5 text-slate-500">
          El orden utiliza el rating del encuentro como
          referencia principal cuando está disponible y las
          acciones registradas en ese mismo partido como apoyo:
          goles, asistencias, tiros al arco, creación, regates,
          duelos, recuperaciones, tackles, intercepciones,
          despejes y atajadas. No utiliza los últimos 5 partidos
          para seleccionar estos tres nombres.
        </p>

      </div>

    </section>
  );
}