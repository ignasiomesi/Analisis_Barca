// Operational server-side module.
// Never import into a client component.

import fs from 'node:fs';

export const BASE =
  'https://api.goal-api.com/v1';

export const BARCA =
  'cmr7m55u15efyrx06ndeg0510';

export const FINISHED =
  new Set([
    'FINISHED',
    'AFTER_ET',
    'AFTER_PEN',
  ]);

// =========================================================
// ENV
// =========================================================

/**
 * Carga variables desde .env.local cuando el archivo existe.
 *
 * LOCAL:
 *
 *   .env.local
 *      ↓
 *   process.env
 *
 * CLOUD:
 *
 *   GitHub Secrets / variables del entorno
 *      ↓
 *   process.env
 *
 * En cloud no es necesario crear físicamente .env.local.
 *
 * Las variables que ya existen en process.env tienen
 * prioridad y nunca son sobrescritas por .env.local.
 */
export function loadEnv() {
  const envPath =
    '.env.local';

  if (
    fs.existsSync(
      envPath
    )
  ) {
    const content =
      fs.readFileSync(
        envPath,
        'utf8'
      );

    for (
      const line of
      content.split(
        /\r?\n/u
      )
    ) {
      const trimmed =
        line.trim();

      /*
       * Ignoramos:
       *
       * - líneas vacías
       * - comentarios
       */
      if (
        !trimmed ||
        trimmed.startsWith(
          '#'
        )
      ) {
        continue;
      }

      const match =
        line.match(
          /^\s*(?:export\s+)?([\w]+)\s*=\s*(.*)$/u
        );

      if (
        !match
      ) {
        continue;
      }

      const name =
        match[1];

      /*
       * Si la variable ya viene definida desde
       * el sistema operativo o desde GitHub,
       * NO la reemplazamos.
       */
      if (
        process.env[
          name
        ]
      ) {
        continue;
      }

      let value =
        match[2]
          .trim();

      /*
       * Remueve comillas exteriores:
       *
       * KEY="valor"
       * KEY='valor'
       */
      value =
        value.replace(
          /^(["'])(.*)\1$/u,
          '$2'
        );

      process.env[
        name
      ] =
        value;
    }
  }

  /*
   * Estas variables sí son indispensables
   * para los scripts que utilizan este módulo.
   *
   * Si estamos en cloud y no existe .env.local,
   * simplemente deben estar disponibles
   * dentro de process.env.
   */
  for (
    const name of [
      'GOAL_API_KEY',
      'SUPABASE_URL',
      'SUPABASE_SECRET_KEY',
    ]
  ) {
    if (
      !process.env[
        name
      ]
    ) {
      throw new Error(
        `Falta ${name}`
      );
    }
  }
}

// =========================================================
// CLIENTE GOAL
// =========================================================

export function goalClient() {
  let calls = 0;

  return {
    get calls() {
      return calls;
    },

    async get(path) {
      /**
       * Allowlist estricta.
       *
       * Permitimos solamente:
       *
       * /teams/:id/results
       * /teams/:id/upcoming
       *
       * /fixtures/:id
       * /fixtures/:id/events
       * /fixtures/:id/statistics
       *
       * Nada de odds, predictions,
       * lineups u otros endpoints.
       */
      const allowed =
        /^\/(?:teams\/[A-Za-z0-9_-]+\/(?:results|upcoming)(?:\?.*)?|fixtures\/[A-Za-z0-9_-]+(?:\/(?:events|statistics))?)$/u;

      if (
        !allowed.test(
          path
        )
      ) {
        throw new Error(
          `Endpoint no permitido: ${path}`
        );
      }

      calls++;

      const response =
        await fetch(
          BASE +
            path,
          {
            headers: {
              Authorization:
                `Bearer ${process.env.GOAL_API_KEY}`,
            },

            signal:
              AbortSignal.timeout(
                30000
              ),
          }
        );

      if (
        !response.ok
      ) {
        throw new Error(
          `GOAL API HTTP ${response.status} (${path})`
        );
      }

      const body =
        await response.json();

      if (
        body.success !==
          true ||
        body.data ==
          null
      ) {
        throw new Error(
          'Respuesta GOAL API inválida'
        );
      }

      return body;
    },
  };
}

// =========================================================
// NÚMEROS
// =========================================================

export function number(
  value
) {
  if (
    value == null ||
    String(
      value
    ).trim() ===
      ''
  ) {
    return null;
  }

  const n =
    Number(
      String(
        value
      ).replace(
        /%$/u,
        ''
      )
    );

  return (
    Number.isFinite(
      n
    ) &&
    n >=
      0
      ? n
      : null
  );
}

// =========================================================
// NORMALIZACIÓN
// =========================================================

export const normalize =
  value =>
    String(
      value
    )
      .normalize(
        'NFD'
      )
      .replace(
        /\p{Diacritic}/gu,
        ''
      )
      .toLowerCase()
      .replace(
        /[^a-z0-9]/gu,
        ''
      );

const aliases = {
  fcbarcelona:
    'barcelona',

  celta:
    'celtavigo',

  celtadevigo:
    'celtavigo',

  athleticbilbao:
    'athleticclub',

  athbilbao:
    'athleticclub',

  atleticodemadrid:
    'atleticomadrid',

  atlmadrid:
    'atleticomadrid',

  realvalladolid:
    'valladolid',

  betis:
    'realbetis',

  valenciacf:
    'valencia',

  racingdesantander:
    'racingsantander',

  sevillafc:
    'sevilla',

  championsleague:
    'uefachampionsleague',

  spanishsupercup:
    'supercup',

  supercopadeespana:
    'supercup',
};

export const canonical =
  value =>
    aliases[
      normalize(
        value
      )
    ] ??
    normalize(
      value
    );

// =========================================================
// CLASIFICACIÓN DE COMPETICIONES
// =========================================================

/**
 * Competiciones oficiales que ya conocemos.
 *
 * La lista se mantiene para compatibilidad y
 * reconocimiento explícito, pero YA NO funciona
 * como una allowlist cerrada.
 */
const KNOWN_OFFICIAL_COMPETITIONS =
  new Set([
    'laliga',
    'uefachampionsleague',
    'uefaeuropaleague',
    'uefaconferenceleague',
    'copadelrey',
    'supercup',
    'uefasupercup',
    'fifaclubworldcup',
    'fifaintercontinentalcup',
  ]);

/**
 * Palabras que indican que un encuentro
 * probablemente no pertenece a una competición
 * oficial.
 */
const FRIENDLY_PATTERN =
  /friendly|friendlies|club[\s-]*friendly|amistoso|amistosos|pre[\s-]*season|preseason|pretemporada|testimonial|exhibition|exhibicion|gamper|training[\s-]*match/iu;

/**
 * Evita imprimir la misma advertencia muchas
 * veces durante una sola ejecución.
 */
const genericOfficialWarnings =
  new Set();

/**
 * Determina si un fixture pertenece a una
 * competición oficial.
 *
 * REGLAS:
 *
 * 1. Sin nombre de competición:
 *    abortamos.
 *
 * 2. Señales claras de amistoso:
 *    false.
 *
 * 3. Competición oficial conocida:
 *    true.
 *
 * 4. Competición nueva:
 *    si tiene nombre válido y no presenta
 *    señales de amistoso, se acepta.
 */
export function official(
  fixture
) {
  const name =
    String(
      fixture?.league
        ?.name ??
      fixture?.leagueName ??
      ''
    ).trim();

  if (
    !name
  ) {
    throw new Error(
      'Fixture sin competición identificable'
    );
  }

  const metadata =
    [
      name,

      fixture?.league
        ?.type,

      fixture?.leagueType,

      fixture?.competitionType,

      fixture?.stageName,
    ]
      .filter(
        value =>
          value != null &&
          String(
            value
          ).trim() !==
            ''
      )
      .join(
        ' '
      );

  if (
    FRIENDLY_PATTERN.test(
      metadata
    )
  ) {
    return false;
  }

  const normalized =
    canonical(
      name
    );

  if (
    !normalized
  ) {
    throw new Error(
      `Competición inválida: ${name}`
    );
  }

  if (
    KNOWN_OFFICIAL_COMPETITIONS.has(
      normalized
    )
  ) {
    return true;
  }

  if (
    !genericOfficialWarnings.has(
      normalized
    )
  ) {
    genericOfficialWarnings.add(
      normalized
    );

    console.warn(
      `[goal-api] Competición no catalogada aceptada como oficial: ${name}`
    );
  }

  return true;
}

// =========================================================
// ÚLTIMOS 20
// =========================================================

export function selectWindow(
  rows,
  team,
  now = Date.now()
) {
  const unique =
    new Map();

  for (
    const fixture of
    rows
  ) {
    if (
      ![
        fixture.homeTeamId,
        fixture.awayTeamId,
      ].includes(
        team
      )
    ) {
      throw new Error(
        'Fixture de otro equipo'
      );
    }

    if (
      !FINISHED.has(
        fixture.matchStatus
      ) ||
      !official(
        fixture
      )
    ) {
      continue;
    }

    const kickoff =
      Date.parse(
        fixture.kickoffUtc
      );

    if (
      !Number.isFinite(
        kickoff
      )
    ) {
      throw new Error(
        'Fecha inválida'
      );
    }

    if (
      kickoff >
      now
    ) {
      continue;
    }

    if (
      number(
        fixture.homeTeamScore
      ) ==
        null ||
      number(
        fixture.awayTeamScore
      ) ==
        null
    ) {
      throw new Error(
        'Finalizado sin marcador'
      );
    }

    unique.set(
      fixture.id,
      fixture
    );
  }

  const result =
    [
      ...unique.values(),
    ]
      .sort(
        (
          a,
          b
        ) =>
          Date.parse(
            b.kickoffUtc
          ) -
          Date.parse(
            a.kickoffUtc
          )
      )
      .slice(
        0,
        20
      );

  if (
    result.length !==
      20
  ) {
    throw new Error(
      `Solo ${result.length} oficiales completados para ${team}; ventana anterior conservada`
    );
  }

  return result;
}

// =========================================================
// PRÓXIMO PARTIDO
// =========================================================

export function selectNext(
  rows,
  now = Date.now()
) {
  return rows
    .filter(
      fixture =>
        fixture.matchStatus ===
          'SCHEDULED' &&
        Date.parse(
          fixture.kickoffUtc
        ) >
          now &&
        official(
          fixture
        )
    )
    .sort(
      (
        a,
        b
      ) =>
        Date.parse(
          a.kickoffUtc
        ) -
        Date.parse(
          b.kickoffUtc
        )
    )[0];
}

// =========================================================
// ESTADÍSTICAS
// =========================================================

export const STAT_TYPES = {
  corners: [
    'Corners',
  ],

  posesion: [
    'Ball Possession',
  ],

  tiros: [
    'Shots Total',
  ],

  tiros_arco: [
    'Shots On Goal',
  ],

  tiros_bloqueados: [
    'Shots Blocked',
  ],

  tiros_dentro_area: [
    'Shots Inside Box',
  ],

  tiros_fuera_area: [
    'Shots Outside Box',
  ],

  faltas: [
    'Fouls',
  ],

  offsides: [
    'Offsides',
  ],

  amarillas: [
    'Yellow Cards',
  ],

  rojas: [
    'Red Cards',
  ],

  pases: [
    'Passes Total',
  ],

  pases_correctos: [
    'Passes Accurate',
  ],

  porcentaje_pases: [
    'Passes %',
  ],

  atajadas: [
    'Saves',
  ],
};

export const STAT_COLUMNS =
  Object.keys(
    STAT_TYPES
  ).flatMap(
    key => [
      `${key}_local`,
      `${key}_visitante`,
    ]
  );

// =========================================================
// MAPEO DE ESTADÍSTICAS
// =========================================================

export function mapStats(
  body,
  warn = warning =>
    console.warn(
      JSON.stringify(
        warning
      )
    )
) {
  const rows =
    body.data
      ?.match
      ?.fullTime;

  if (
    !Array.isArray(
      rows
    )
  ) {
    throw new Error(
      'Formato de estadísticas desconocido'
    );
  }

  const result = {};

  const grouped =
    new Map();

  for (
    const row of
    rows
  ) {
    const values =
      grouped.get(
        row.type
      ) ??
      new Map();

    const pair = {
      home:
        row.home ??
        null,

      away:
        row.away ??
        null,
    };

    values.set(
      JSON.stringify(
        pair
      ),
      pair
    );

    grouped.set(
      row.type,
      values
    );
  }

  const conflicts =
    new Set();

  for (
    const [
      type,
      values,
    ] of grouped
  ) {
    if (
      values.size >
      1
    ) {
      conflicts.add(
        type
      );

      warn({
        warning:
          'Estadística contradictoria',

        fixtureId:
          body.fixtureId ??
          null,

        type,

        period:
          'fullTime',

        values: [
          ...values.values(),
        ],
      });
    }
  }

  for (
    const [
      name,
      types,
    ] of Object.entries(
      STAT_TYPES
    )
  ) {
    for (
      const [
        side,
        suffix,
      ] of [
        [
          'home',
          'local',
        ],

        [
          'away',
          'visitante',
        ],
      ]
    ) {
      let value =
        null;

      for (
        const type of
        types
      ) {
        /**
         * Si hay conflicto,
         * invalidamos el par completo.
         */
        if (
          conflicts.has(
            type
          )
        ) {
          break;
        }

        const pair =
          grouped
            .get(
              type
            )
            ?.values()
            .next()
            .value;

        if (
          pair
        ) {
          value =
            number(
              pair[
                side
              ]
            );

          break;
        }
      }

      result[
        `${name}_${suffix}`
      ] =
        value;
    }
  }

  for (
    const side of [
      'local',
      'visitante',
    ]
  ) {
    if (
      !conflicts.has(
        'Passes %'
      ) &&
      result[
        `porcentaje_pases_${side}`
      ] ==
        null &&
      result[
        `pases_${side}`
      ] >
        0 &&
      result[
        `pases_correctos_${side}`
      ] !=
        null
    ) {
      result[
        `porcentaje_pases_${side}`
      ] =
        Math.round(
          (
            result[
              `pases_correctos_${side}`
            ] /
            result[
              `pases_${side}`
            ]
          ) *
            10000
        ) /
        100;
    }
  }

  return result;
}

// =========================================================
// MAPEO DE EVENTOS
// =========================================================

export function mapEvents(
  body
) {
  if (
    !Array.isArray(
      body.data
    )
  ) {
    throw new Error(
      'Formato de eventos desconocido'
    );
  }

  return body.data
    .filter(
      event =>
        /GOAL|CARD/iu.test(
          event.type
        )
    )
    .map(
      event => {
        const goal =
          event.type ===
          'GOAL';

        const card =
          String(
            event.card ??
            event.info ??
            event.type
          );

        const type =
          goal
            ? 'gol'
            : /red|second yellow/iu.test(
                  card
                )
              ? 'roja'
              : /yellow/iu.test(
                    card
                  )
                ? 'amarilla'
                : 'otro';

        const home =
          goal
            ? event.homeScorer
            : (
                event.homeFault ??
                event.homePlayer
              );

        const away =
          goal
            ? event.awayScorer
            : (
                event.awayFault ??
                event.awayPlayer
              );

        const minute =
          String(
            event.time ??
            ''
          ).match(
            /^(\d+)(?:\+(\d+))?$/u
          );

        return {
          tipo:
            type,

          minuto:
            minute
              ? Number(
                  minute[1]
                )
              : null,

          minuto_extra:
            minute?.[2]
              ? Number(
                  minute[2]
                )
              : null,

          side:
            home
              ? 'home'
              : away
                ? 'away'
                : null,

          jugador:
            home ||
            away ||
            null,

          asistente:
            (
              home
                ? event.homeAssist
                : event.awayAssist
            ) ||
            null,

          detalle:
            event.info ??
            event.card ??
            null,
        };
      }
    );
}

// =========================================================
// FIRMA
// =========================================================

export const signature =
  fixture =>
    [
      fixture.matchStatus,
      fixture.homeTeamScore,
      fixture.awayTeamScore,
    ].join(
      ':'
    );

// =========================================================
// VERIFICAR ESTADÍSTICAS COMPLETAS
// =========================================================

export function completeStats(
  row
) {
  return (
    !!row &&
    STAT_COLUMNS.every(
      column =>
        row[
          column
        ] !=
        null
    )
  );
}

// =========================================================
// VERIFICAR EVENTOS COMPLETOS
// =========================================================

export function completeEvents(
  events,
  stats,
  match
) {
  if (
    !stats
  ) {
    return false;
  }

  return [
    [
      'local',
      match.equipo_local_id,
      match.goles_local,
    ],

    [
      'visitante',
      match.equipo_visitante_id,
      match.goles_visitante,
    ],
  ].every(
    ([
      side,
      team,
      goals,
    ]) =>
      goals !=
        null &&
      [
        'amarillas',
        'rojas',
      ].every(
        key =>
          stats[
            `${key}_${side}`
          ] !=
          null
      ) &&
      [
        [
          'gol',
          goals,
        ],

        [
          'amarilla',
          stats[
            `amarillas_${side}`
          ],
        ],

        [
          'roja',
          stats[
            `rojas_${side}`
          ],
        ],
      ].every(
        ([
          type,
          count,
        ]) =>
          events.filter(
            event =>
              event.equipo_id ===
                team &&
              event.tipo ===
                type &&
              event.jugador &&
              event.minuto !=
                null
          ).length ===
          count
      )
  );
}