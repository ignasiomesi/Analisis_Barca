/** Pure calculations. Database access is exposed only by statistical-engine.ts. */

export type SampleQuality =
  | 'unavailable'
  | 'very_low'
  | 'low'
  | 'moderate'
  | 'strong';

export type Metric = {
  value: number | null;
  sampleSize: number;
  coveragePct: number;

  /**
   * Calidad de cobertura:
   * ¿qué porcentaje de los partidos disponibles tenía este dato?
   */
  reliability:
    | 'sufficient_coverage'
    | 'low_coverage'
    | 'unavailable';

  /**
   * Calidad por cantidad real de observaciones.
   * Es independiente de la cobertura.
   */
  sampleQuality: SampleQuality;
};

type Team = {
  id: number;
  nombre: string;
};

type Stats = Record<string, number | null>;

type Match = {
  id: number;
  fecha: string;
  estado: string;

  equipo_local_id: number;
  equipo_visitante_id: number;

  goles_local: number | null;
  goles_visitante: number | null;

  /**
   * Se cargan desde Supabase para poder identificar
   * al rival histórico de cada partido.
   */
  equipo_local?: Team;
  equipo_visitante?: Team;

  competicion: {
    id: number;
    nombre: string;
  };

  estadisticas_partido: Stats | null;
};

export type Snapshot = {
  actualizado_at: string;

  equipo: Team;
  rival: Team;

  proximo: Match;

  ventanas: {
    rol: 'barcelona' | 'rival';
    posicion: number;
    partido: Match;
  }[];
};

type Observation = {
  match: Match;
  venue: 'home' | 'away';
  gf: number | null;
  ga: number | null;
  stats: Stats;
};

const finite = (v: unknown): v is number =>
  typeof v === 'number' &&
  Number.isFinite(v) &&
  v >= 0;

const rounded = (n: number) =>
  Math.round(n * 1e6) / 1e6;

const sum = (values: number[]) =>
  values.reduce((a, b) => a + b, 0);

const sizes = [5, 10, 20] as const;

export const COVERAGE_THRESHOLD = 80;

/**
 * Calidad de una muestra según la cantidad real de observaciones.
 *
 * 0     -> unavailable
 * 1-2   -> very_low
 * 3-4   -> low
 * 5-7   -> moderate
 * 8+    -> strong
 */
export function classifySampleSize(
  sampleSize: number
): SampleQuality {
  if (sampleSize <= 0) {
    return 'unavailable';
  }

  if (sampleSize <= 2) {
    return 'very_low';
  }

  if (sampleSize <= 4) {
    return 'low';
  }

  if (sampleSize <= 7) {
    return 'moderate';
  }

  return 'strong';
}

function metric(
  value: number | null,
  sampleSize: number,
  total: number
): Metric {
  const coveragePct = total
    ? rounded(
        (sampleSize / total) *
          100
      )
    : 0;

  return {
    value:
      value === null
        ? null
        : rounded(value),

    sampleSize,

    coveragePct,

    reliability:
      value === null
        ? 'unavailable'
        : coveragePct <
            COVERAGE_THRESHOLD
          ? 'low_coverage'
          : 'sufficient_coverage',

    sampleQuality:
      classifySampleSize(
        sampleSize
      ),
  };
}

function aggregate(
  values: (number | null)[],
  total: number,
  mode: 'sum' | 'mean' = 'mean'
) {
  const valid =
    values.filter(finite);

  return metric(
    valid.length
      ? sum(valid) /
          (mode === 'mean'
            ? valid.length
            : 1)
      : null,

    valid.length,
    total
  );
}

function ratio(
  pairs: [
    number | null,
    number | null,
  ][],
  total: number,
  scale = 1
) {
  const valid = pairs.filter(
    (
      p
    ): p is [
      number,
      number,
    ] =>
      finite(p[0]) &&
      finite(p[1]) &&
      p[1] > 0
  );

  return metric(
    valid.length
      ? (scale *
          sum(
            valid.map(
              (p) => p[0]
            )
          )) /
        sum(
          valid.map(
            (p) => p[1]
          )
        )
      : null,

    valid.length,
    total
  );
}

function observe(
  match: Match,
  teamId: number
): Observation {
  const home =
    match.equipo_local_id ===
    teamId;

  if (
    !home &&
    match.equipo_visitante_id !==
      teamId
  ) {
    throw new Error(
      `Partido ${match.id} ajeno al equipo ${teamId}`
    );
  }

  const suffix =
    home
      ? 'local'
      : 'visitante';

  const stats =
    Object.fromEntries(
      Object.entries(
        match.estadisticas_partido ??
          {}
      )
        .filter(([k]) =>
          k.endsWith(
            `_${suffix}`
          )
        )
        .map(([k, v]) => [
          k.slice(
            0,
            -suffix.length - 1
          ),

          finite(v)
            ? v
            : null,
        ])
    );

  return {
    match,

    venue:
      home
        ? 'home'
        : 'away',

    gf:
      home
        ? match.goles_local
        : match.goles_visitante,

    ga:
      home
        ? match.goles_visitante
        : match.goles_local,

    stats,
  };
}

function summarize(
  rows: Observation[],
  requestedSize: number,
  parentCount: number,
  venue: string | null
) {
  const n = rows.length;

  const outcome = (
    predicate: (
      gf: number,
      ga: number
    ) => boolean
  ) =>
    aggregate(
      rows.map((r) =>
        finite(r.gf) &&
        finite(r.ga)
          ? Number(
              predicate(
                r.gf,
                r.ga
              )
            )
          : null
      ),

      n,
      'sum'
    );

  const goalCount = (
    key: 'gf' | 'ga',
    predicate: (
      v: number
    ) => boolean
  ) =>
    aggregate(
      rows.map((r) =>
        finite(r[key])
          ? Number(
              predicate(
                r[key]
              )
            )
          : null
      ),

      n,
      'sum'
    );

  const avg = (
    key: string
  ) =>
    aggregate(
      rows.map(
        (r) =>
          r.stats[key] ??
          null
      ),

      n
    );

  const metrics = {
    played:
      metric(n, n, n),

    wins:
      outcome(
        (a, b) => a > b
      ),

    draws:
      outcome(
        (a, b) => a === b
      ),

    losses:
      outcome(
        (a, b) => a < b
      ),

    goalsFor:
      aggregate(
        rows.map(
          (r) => r.gf
        ),

        n,
        'sum'
      ),

    goalsAgainst:
      aggregate(
        rows.map(
          (r) => r.ga
        ),

        n,
        'sum'
      ),

    goalsForAverage:
      aggregate(
        rows.map(
          (r) => r.gf
        ),

        n
      ),

    goalsAgainstAverage:
      aggregate(
        rows.map(
          (r) => r.ga
        ),

        n
      ),

    cleanSheets:
      goalCount(
        'ga',
        (v) => v === 0
      ),

    matchesScoring:
      goalCount(
        'gf',
        (v) => v >= 1
      ),

    shotsAverage:
      avg('tiros'),

    shotsOnTargetAverage:
      avg('tiros_arco'),

    finishingRatio:
      ratio(
        rows.map((r) => [
          r.gf,
          r.stats
            .tiros_arco ??
            null,
        ]),

        n
      ),

    cornersAverage:
      avg('corners'),

    foulsAverage:
      avg('faltas'),

    offsidesAverage:
      avg('offsides'),

    yellowCardsAverage:
      avg('amarillas'),

    redCardsAverage:
      avg('rojas'),

    passesAverage:
      avg('pases'),

    accuratePassesAverage:
      avg(
        'pases_correctos'
      ),

    passAccuracyPct:
      ratio(
        rows.map((r) => {
          const correct =
            r.stats
              .pases_correctos ??
            null;

          const total =
            r.stats.pases ??
            null;

          return finite(
            correct
          ) &&
            finite(total) &&
            correct <= total
            ? [
                correct,
                total,
              ]
            : [
                null,
                null,
              ];
        }),

        n,
        100
      ),

    savesAverage:
      avg('atajadas'),

    possessionAverage:
      avg('posesion'),
  };

  return {
    requestedSize,

    parentWindowSize:
      parentCount,

    sampleSize: n,

    sampleQuality:
      classifySampleSize(n),

    venue,

    dateRange: {
      from:
        rows.at(-1)?.match
          .fecha ??
        null,

      to:
        rows[0]?.match
          .fecha ??
        null,
    },

    matchIds:
      rows.map(
        (r) => r.match.id
      ),

    competitions: [
      ...new Map(
        rows.map((r) => [
          r.match
            .competicion.id,

          r.match
            .competicion,
        ])
      ).values(),
    ],

    metrics,
  };
}

type Summary =
  ReturnType<
    typeof summarize
  >;

const trendKeys = {
  goalsForAverage: 1,
  goalsAgainstAverage: -1,
  shotsAverage: 1,
  shotsOnTargetAverage: 1,
  cornersAverage: 1,
  yellowCardsAverage: -1,
  redCardsAverage: -1,
} as const;

function compare(
  recent: Summary,
  baseline: Summary
) {
  return Object.fromEntries(
    Object.entries(
      trendKeys
    ).map(
      ([name, sign]) => {
        const key =
          name as keyof typeof trendKeys;

        const a =
          recent.metrics[key];

        const b =
          baseline.metrics[key];

        const delta =
          a.value === null ||
          b.value === null
            ? null
            : rounded(
                a.value -
                  b.value
              );

        const trendSampleSize =
          Math.min(
            a.sampleSize,
            b.sampleSize
          );

        return [
          key,

          {
            recent: a,
            baseline: b,

            delta,

            relativeChangePct:
              delta === null ||
              b.value === null ||
              b.value === 0
                ? null
                : rounded(
                    (delta /
                      b.value) *
                      100
                  ),

            direction:
              delta === null
                ? 'unavailable'
                : delta === 0
                  ? 'stable'
                  : delta > 0
                    ? 'up'
                    : 'down',

            change:
              delta === null
                ? 'unavailable'
                : delta === 0
                  ? 'stable'
                  : delta *
                        sign >
                      0
                    ? 'improvement'
                    : 'decline',

            reliability:
              delta === null
                ? 'unavailable'
                : a.reliability ===
                      'low_coverage' ||
                    b.reliability ===
                      'low_coverage'
                  ? 'low_coverage'
                  : 'sufficient_coverage',

            sampleSize:
              trendSampleSize,

            sampleQuality:
              classifySampleSize(
                trendSampleSize
              ),
          },
        ];
      }
    )
  );
}

function teamAnalysis(
  snapshot: Snapshot,
  role:
    | 'barcelona'
    | 'rival'
) {
  const team =
    role === 'barcelona'
      ? snapshot.equipo
      : snapshot.rival;

  const next =
    snapshot.proximo;

  if (
    ![
      next.equipo_local_id,
      next.equipo_visitante_id,
    ].includes(team.id)
  ) {
    throw new Error(
      'Equipo ausente del próximo partido'
    );
  }

  const venue =
    next.equipo_local_id ===
    team.id
      ? 'home'
      : 'away';

  const matches =
    snapshot.ventanas
      .filter(
        (r) =>
          r.rol === role
      )
      .map(
        (r) =>
          r.partido
      );

  if (
    new Set(
      matches.map(
        (m) => m.id
      )
    ).size !==
    matches.length
  ) {
    throw new Error(
      `Partidos duplicados en ${role}`
    );
  }

  for (
    const m of matches
  ) {
    if (
      ![
        'FINISHED',
        'AFTER_ET',
        'AFTER_PEN',
      ].includes(
        m.estado
      ) ||
      !Number.isFinite(
        Date.parse(
          m.fecha
        )
      )
    ) {
      throw new Error(
        `Partido no finalizado o fecha inválida: ${m.id}`
      );
    }

    if (
      /\b(friendl(?:y|ies)|amistos[oa]s?)\b/i.test(
        m.competicion
          .nombre
      )
    ) {
      throw new Error(
        `Amistoso en ventana oficial: ${m.id}`
      );
    }
  }

  const rows = [
    ...matches,
  ]
    .sort(
      (a, b) =>
        Date.parse(
          b.fecha
        ) -
          Date.parse(
            a.fecha
          ) ||
        b.id - a.id
    )
    .slice(0, 20)
    .map(
      (m) =>
        observe(
          m,
          team.id
        )
    );

  /**
   * Serie partido a partido.
   *
   * Para los gráficos:
   * antiguo -> reciente.
   */
  const series = [
    ...rows,
  ]
    .reverse()
    .map((row) => {
      const passes =
        row.stats.pases ??
        null;

      const accuratePasses =
        row.stats
          .pases_correctos ??
        null;

      const passAccuracyPct =
        finite(passes) &&
        passes > 0 &&
        finite(
          accuratePasses
        ) &&
        accuratePasses <=
          passes
          ? rounded(
              (accuratePasses /
                passes) *
                100
            )
          : null;

      /**
       * Rival histórico.
       *
       * Si nuestro equipo fue local,
       * el rival es el visitante.
       *
       * Si nuestro equipo fue visitante,
       * el rival es el local.
       */
      const opponentName =
        row.venue === 'home'
          ? row.match
              .equipo_visitante
              ?.nombre ??
            'Rival'
          : row.match
              .equipo_local
              ?.nombre ??
            'Rival';

      return {
        matchId:
          row.match.id,

        date:
          row.match.fecha,

        competition:
          row.match
            .competicion,

        venue:
          row.venue,

        opponentName,

        goalsFor:
          finite(row.gf)
            ? row.gf
            : null,

        goalsAgainst:
          finite(row.ga)
            ? row.ga
            : null,

        shots:
          row.stats.tiros ??
          null,

        shotsOnTarget:
          row.stats
            .tiros_arco ??
          null,

        corners:
          row.stats.corners ??
          null,

        yellowCards:
          row.stats
            .amarillas ??
          null,

        redCards:
          row.stats.rojas ??
          null,

        fouls:
          row.stats.faltas ??
          null,

        offsides:
          row.stats.offsides ??
          null,

        passes,

        accuratePasses,

        passAccuracyPct,

        saves:
          row.stats.atajadas ??
          null,

        possession:
          row.stats.posesion ??
          null,
      };
    });

  const build = (
    contextual: boolean
  ) => {
    const windows =
      Object.fromEntries(
        sizes.map(
          (size) => {
            const parent =
              rows.slice(
                0,
                size
              );

            const selected =
              contextual
                ? parent.filter(
                    (r) =>
                      r.venue ===
                      venue
                  )
                : parent;

            return [
              size,

              summarize(
                selected,

                size,

                parent.length,

                contextual
                  ? venue
                  : null
              ),
            ];
          }
        )
      ) as Record<
        5 | 10 | 20,
        Summary
      >;

    return {
      windows,

      trends: {
        last5Vs20:
          compare(
            windows[5],
            windows[20]
          ),

        last10Vs20:
          compare(
            windows[10],
            windows[20]
          ),
      },
    };
  };

  return {
    team,

    contextualVenue:
      venue,

    /**
     * Datos partido a partido.
     *
     * Orden:
     * antiguo -> reciente.
     */
    series,

    overall:
      build(false),

    contextual:
      build(true),
  };
}

export function analyzeSnapshot(
  snapshot: Snapshot
) {
  if (
    !snapshot?.equipo ||
    !snapshot.rival ||
    !snapshot.proximo ||
    !Array.isArray(
      snapshot.ventanas
    )
  ) {
    throw new Error(
      'Contexto de análisis incompleto'
    );
  }

  if (
    snapshot.equipo.id ===
    snapshot.rival.id
  ) {
    throw new Error(
      'Barcelona y rival deben ser distintos'
    );
  }

  return {
    version: 1,

    snapshotUpdatedAt:
      snapshot.actualizado_at,

    methodology: {
      coverageThresholdPct:
        COVERAGE_THRESHOLD,

      sampleQuality: {
        unavailable: 0,
        veryLow: '1-2',
        low: '3-4',
        moderate: '5-7',
        strong: '8+',
      },

      contextual:
        'venue_filter_within_each_recent_window',

      ratios:
        'ratio_of_sums_on_paired_records_with_positive_denominator',

      finishingUnit:
        'goals_per_shot_on_target',

      passAccuracyUnit:
        'percent',

      trends:
        'overlapping_windows_descriptive_not_causal',

      scores:
        'stored_final_score_no_regulation_time_adjustment',
    },

    nextMatch: {
      id:
        snapshot.proximo.id,

      date:
        snapshot.proximo
          .fecha,

      home:
        snapshot.proximo
          .equipo_local_id ===
        snapshot.equipo.id
          ? snapshot.equipo
          : snapshot.rival,

      away:
        snapshot.proximo
          .equipo_visitante_id ===
        snapshot.equipo.id
          ? snapshot.equipo
          : snapshot.rival,

      competition:
        snapshot.proximo
          .competicion,
    },

    barcelona:
      teamAnalysis(
        snapshot,
        'barcelona'
      ),

    rival:
      teamAnalysis(
        snapshot,
        'rival'
      ),
  };
}