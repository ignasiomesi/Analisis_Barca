import { createClient } from '@supabase/supabase-js';

import {
  BARCA,
  loadEnv,
  goalClient,
  canonical,
  selectWindow,
  selectNext,
  official,
  number,
  mapStats,
  mapEvents,
  STAT_COLUMNS,
  completeStats,
  completeEvents,
  signature,
} from './lib/goal-api.mjs';

loadEnv();

const api = goalClient();

const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },

    global: {
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          signal:
            AbortSignal.timeout(
              30000
            ),
        }),
    },
  }
);

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(name) {
  const prefix =
    `--${name}=`;

  const argument =
    process.argv.find(
      value =>
        value.startsWith(
          prefix
        )
    );

  return argument
    ? argument.slice(
        prefix.length
      )
    : null;
}

const preview =
  process.argv.includes(
    '--preview'
  );

/*
 * MODO DE PRUEBA DE CAMBIO DE RIVAL
 *
 * Ejemplo:
 *
 * --test-next-offset=0
 * próximo partido real.
 *
 * --test-next-offset=1
 * segundo partido futuro oficial.
 *
 * --test-next-offset=2
 * tercer partido futuro oficial.
 *
 * IMPORTANTE:
 * este modo solamente está permitido junto a --preview.
 * Nunca modifica analisis_partidos ni ninguna otra tabla.
 */
const rawTestNextOffset =
  getArg(
    'test-next-offset'
  );

const testNextEnabled =
  rawTestNextOffset !==
  null;

const TEST_NEXT_OFFSET =
  testNextEnabled
    ? Number(
        rawTestNextOffset
      )
    : 0;

if (
  testNextEnabled &&
  !preview
) {
  throw new Error(
    '--test-next-offset solo puede utilizarse junto a --preview.'
  );
}

if (
  testNextEnabled &&
  (
    !Number.isInteger(
      TEST_NEXT_OFFSET
    ) ||
    TEST_NEXT_OFFSET <
      0 ||
    TEST_NEXT_OFFSET >
      49
  )
) {
  throw new Error(
    '--test-next-offset debe ser un entero entre 0 y 49.'
  );
}

let avoided = 0;

/**
 * Estados que consideramos definitivamente
 * terminados dentro de nuestra base.
 *
 * FT se mantiene porque existe en datos históricos.
 */
const FINAL_STATUSES =
  new Set([
    'FINISHED',
    'AFTER_ET',
    'AFTER_PEN',
    'FT',
    'AET',
    'PEN',
  ]);

/**
 * Revisamos partidos no finalizados de los últimos
 * 7 días para corregir posibles desfases entre:
 *
 * /results
 * /upcoming
 * /fixtures/:id
 */
const RECENT_RECONCILIATION_MS =
  7 *
  24 *
  60 *
  60 *
  1000;

async function rows(
  table
) {
  const result = [];

  for (
    let offset = 0;
    ;
    offset += 1000
  ) {
    const {
      data,
      error,
    } = await db
      .from(table)
      .select('*')
      .order('id')
      .range(
        offset,
        offset + 999
      );

    if (error) {
      throw new Error(
        `No se pudo leer ${table}: ${error.code}`
      );
    }

    result.push(...data);

    if (
      data.length <
      1000
    ) {
      return result;
    }
  }
}

function nameResolver(
  existing
) {
  return name => {
    const matches =
      existing.filter(
        x =>
          canonical(
            x.nombre
          ) ===
          canonical(
            name
          )
      );

    if (
      matches.length > 1
    ) {
      throw new Error(
        `Referencia ambigua: ${name}`
      );
    }

    return (
      matches[0]?.nombre ??
      name
    );
  };
}

function identity(f) {
  return [
    f.date.slice(0, 10),
    canonical(f.home),
    canonical(f.away),
    canonical(
      f.competition
    ),
  ].join('|');
}

function report(window) {
  const competitions = {};

  for (
    const f of window
  ) {
    competitions[
      f.league.name
    ] =
      (
        competitions[
          f.league.name
        ] ?? 0
      ) + 1;
  }

  return {
    count:
      window.length,

    from:
      window.at(-1)
        ?.kickoffUtc ??
      null,

    to:
      window[0]
        ?.kickoffUtc ??
      null,

    competitions,
  };
}

/**
 * GOAL podría devolver el fixture directamente,
 * dentro de un array o bajo alguna propiedad interna.
 *
 * Este helper evita depender de una única forma.
 */
function extractFixtureDetail(
  response
) {
  const data =
    response?.data;

  if (!data) {
    return null;
  }

  if (
    Array.isArray(data)
  ) {
    return (
      data[0] ??
      null
    );
  }

  if (
    data.fixture
  ) {
    return data.fixture;
  }

  if (
    data.match &&
    data.match.id
  ) {
    return data.match;
  }

  return data;
}

// =========================================================
// PRÓXIMO PARTIDO DE PRUEBA
// =========================================================

/*
 * selectNext() sigue siendo la fuente normal
 * para producción.
 *
 * Esta función existe únicamente para probar
 * de forma controlada qué ocurriría si el
 * "próximo partido" fuera otro fixture futuro.
 */
function selectUpcomingByOffset(
  fixtures,
  now,
  offset
) {
  const candidates =
    fixtures
      .filter(
        fixture => {
          if (
            !fixture
          ) {
            return false;
          }

          if (
            ![
              fixture.homeTeamId,
              fixture.awayTeamId,
            ].includes(
              BARCA
            )
          ) {
            return false;
          }

          if (
            !official(
              fixture
            )
          ) {
            return false;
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
            return false;
          }

          return (
            kickoff >
            now
          );
        }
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
      );

  if (
    candidates.length ===
    0
  ) {
    throw new Error(
      'No existen partidos futuros oficiales para realizar la simulación.'
    );
  }

  if (
    offset >=
    candidates.length
  ) {
    throw new Error(
      [
        `--test-next-offset=${offset} está fuera del rango disponible.`,
        `Partidos futuros oficiales encontrados: ${candidates.length}.`,
        `Offset máximo disponible: ${candidates.length - 1}.`,
      ].join(' ')
    );
  }

  return candidates[
    offset
  ];
}

async function main() {
  const callsBefore =
    api.calls;

  const avoidedBefore =
    avoided;

  // =====================================================
  // VERIFICAR MIGRACIÓN
  // =====================================================

  const schemaResponse =
    await fetch(
      `${process.env.SUPABASE_URL}/rest/v1/`,
      {
        headers: {
          apikey:
            process.env
              .SUPABASE_SECRET_KEY,

          Authorization:
            `Bearer ${process.env.SUPABASE_SECRET_KEY}`,
        },

        signal:
          AbortSignal.timeout(
            30000
          ),
      }
    );

  if (
    !schemaResponse.ok
  ) {
    throw new Error(
      `No se pudo inspeccionar esquema: HTTP ${schemaResponse.status}`
    );
  }

  const schema =
    await schemaResponse.json();

  const migrationReady =
    !!schema.paths?.[
      '/rpc/import_goal_window'
    ] &&
    STAT_COLUMNS.every(
      k =>
        schema
          .definitions
          ?.estadisticas_partido
          ?.properties?.[k]
    ) &&
    !!schema
      .definitions
      ?.partido_fuentes
      ?.properties
      ?.firma_enriquecimiento;

  if (
    !migrationReady &&
    !preview
  ) {
    throw new Error(
      'Aplica supabase/migrations/202609190001_goal_analysis.sql antes de sincronizar. No se modificó Supabase.'
    );
  }

  // =====================================================
  // DATOS BASE
  // =====================================================

  const [
    barcaResults,
    upcoming,
    teams,
    competitions,
    seasons,
    matches,
    sources,
    links,
    events,
    stats,
  ] =
    await Promise.all([
      api.get(
        `/teams/${BARCA}/results?limit=100&offset=0`
      ),

      api.get(
        `/teams/${BARCA}/upcoming?limit=50`
      ),

      ...[
        'equipos',
        'competiciones',
        'temporadas',
        'partidos',
        'fuentes_datos',
        'partido_fuentes',
        'eventos_partido',
        'estadisticas_partido',
      ].map(rows),
    ]);

  if (
    upcoming.data.some(
      f =>
        ![
          f.homeTeamId,
          f.awayTeamId,
        ].includes(
          BARCA
        )
    )
  ) {
    throw new Error(
      'Próximos partidos de otro equipo'
    );
  }

  if (
    upcoming.data.length >=
    50
  ) {
    throw new Error(
      'Upcoming saturó el límite de 50; no se puede asegurar cuál es el próximo. Ventana anterior conservada.'
    );
  }

  const now =
    Date.now();

  // =====================================================
  // RESOLUCIÓN DE NOMBRES / IDS
  // =====================================================

  const teamName =
    nameResolver(
      teams
    );

  const competitionName =
    nameResolver(
      competitions
    );

  const teamById =
    new Map(
      teams.map(
        x => [
          x.id,
          x.nombre,
        ]
      )
    );

  const competitionById =
    new Map(
      competitions.map(
        x => [
          x.id,
          x.nombre,
        ]
      )
    );

  const sourceId =
    sources.find(
      x =>
        x.nombre ===
        'GOAL API'
    )?.id;

  if (!sourceId) {
    throw new Error(
      'No existe la fuente GOAL API en Supabase'
    );
  }

  const dbIdentity =
    m =>
      identity({
        date:
          new Date(
            m.fecha
          ).toISOString(),

        home:
          teamById.get(
            m.equipo_local_id
          ),

        away:
          teamById.get(
            m.equipo_visitante_id
          ),

        competition:
          competitionById.get(
            m.competicion_id
          ),
      });

  const existingKeys =
    new Set();

  for (
    const m of matches
  ) {
    const key =
      dbIdentity(m);

    if (
      existingKeys.has(
        key
      )
    ) {
      throw new Error(
        `Duplicado preexistente: ${key}`
      );
    }

    existingKeys.add(
      key
    );
  }

  // =====================================================
  // RECONCILIACIÓN DE PARTIDOS RECIENTES
  // =====================================================

  /**
   * Hay un pequeño desfase posible entre endpoints:
   *
   * /upcoming puede quitar un partido apenas termina,
   * mientras /results todavía no lo incorpora.
   *
   * En ese momento el partido podría quedar guardado
   * como SCHEDULED en Supabase aunque ya haya terminado.
   *
   * Aquí revisamos directamente /fixtures/:id.
   */
  async function reconcileRecentFixtures(
    resultFixtures,
    internalTeamId
  ) {
    const reconciled = [
      ...resultFixtures,
    ];

    /*
     * IDs que el endpoint /results
     * ya devolvió.
     */
    const resultExternalIds =
      new Set(
        reconciled
          .map(
            fixture =>
              fixture?.id
          )
          .filter(
            id =>
              id !== null &&
              id !== undefined
          )
          .map(
            id =>
              String(id)
          )
      );

    /*
     * Revisamos partidos recientes almacenados
     * en Supabase cuando:
     *
     * 1. todavía no aparecen como finalizados
     *
     * O
     *
     * 2. ya están finalizados en nuestra BD,
     *    pero GOAL todavía no los devolvió
     *    en /results.
     *
     * Esto evita que un partido recién terminado
     * desaparezca temporalmente de la ventana.
     */
    const recentStored =
      matches.filter(
        match => {
          const kickoff =
            Date.parse(
              match.fecha
            );

          const belongsToTeam =
            match.equipo_local_id ===
              internalTeamId ||
            match.equipo_visitante_id ===
              internalTeamId;

          const recent =
            Number.isFinite(
              kickoff
            ) &&
            kickoff <=
              now &&
            kickoff >=
              now -
                RECENT_RECONCILIATION_MS;

          if (
            !belongsToTeam ||
            !recent
          ) {
            return false;
          }

          const link =
            links.find(
              item =>
                item.fuente_id ===
                  sourceId &&
                item.partido_id ===
                  match.id
            );

          /*
           * Sin external_id de GOAL no podemos
           * consultar /fixtures/:id.
           */
          if (
            !link?.external_id
          ) {
            return false;
          }

          const unfinished =
            !FINAL_STATUSES.has(
              String(
                match.estado
              ).toUpperCase()
            );

          const missingFromResults =
            !resultExternalIds.has(
              String(
                link.external_id
              )
            );

          return (
            unfinished ||
            missingFromResults
          );
        }
      );

    for (
      const match of
      recentStored
    ) {
      const link =
        links.find(
          item =>
            item.fuente_id ===
              sourceId &&
            item.partido_id ===
              match.id
        );

      if (
        !link?.external_id
      ) {
        continue;
      }

      const detail =
        await api.get(
          `/fixtures/${link.external_id}`
        );

      const fixture =
        extractFixtureDetail(
          detail
        );

      if (
        !fixture?.id
      ) {
        console.log(
          `[reconcile] Partido ${match.id}: GOAL no devolvió fixture utilizable`
        );

        continue;
      }

      const index =
        reconciled.findIndex(
          item =>
            String(
              item.id
            ) ===
            String(
              fixture.id
            )
        );

      if (
        index >= 0
      ) {
        reconciled[index] =
          fixture;
      } else {
        reconciled.push(
          fixture
        );
      }

      resultExternalIds.add(
        String(
          fixture.id
        )
      );

      console.log(
        `[reconcile] ${match.id} ${match.estado} -> ${fixture.matchStatus ?? "UNKNOWN"}`
      );
    }

    return reconciled;
  }

  // =====================================================
  // BARCELONA
  // =====================================================

  const barcaDbName =
    teamName(
      'Barcelona'
    );

  const barcaDbTeam =
    teams.find(
      team =>
        canonical(
          team.nombre
        ) ===
        canonical(
          barcaDbName
        )
    );

  if (
    !barcaDbTeam
  ) {
    throw new Error(
      'Barcelona no existe en equipos'
    );
  }

  const reconciledBarcaResults =
    await reconcileRecentFixtures(
      barcaResults.data,
      barcaDbTeam.id
    );

  const barca =
    selectWindow(
      reconciledBarcaResults,
      BARCA,
      now
    );

  // =====================================================
  // PRÓXIMO PARTIDO REAL
  // =====================================================

  const realNext =
    selectNext(
      upcoming.data,
      now
    );

  if (!realNext) {
    throw new Error(
      'No hay próximo partido oficial. Ventana anterior conservada.'
    );
  }

  // =====================================================
  // PRÓXIMO PARTIDO UTILIZADO
  // =====================================================

  /*
   * En producción siempre utilizamos realNext.
   *
   * En preview podemos elegir otro partido futuro
   * para comprobar que el sistema cambia de rival
   * de forma automática.
   */
  const next =
    testNextEnabled
      ? selectUpcomingByOffset(
          upcoming.data,
          now,
          TEST_NEXT_OFFSET
        )
      : realNext;

  const rivalExternalId =
    next.homeTeamId ===
    BARCA
      ? next.awayTeamId
      : next.homeTeamId;

  const rivalTeam =
    next.homeTeamId ===
    BARCA
      ? next.awayTeam
      : next.homeTeam;

  if (
    !rivalExternalId ||
    !rivalTeam?.name
  ) {
    throw new Error(
      'Rival sin identidad'
    );
  }

  // =====================================================
  // RIVAL
  // =====================================================

  const rivalResultsResponse =
    await api.get(
      `/teams/${rivalExternalId}/results?limit=100&offset=0`
    );

  const rivalDbName =
    teamName(
      rivalTeam.name
    );

  const rivalDbTeam =
    teams.find(
      team =>
        canonical(
          team.nombre
        ) ===
        canonical(
          rivalDbName
        )
    );

  const reconciledRivalResults =
    rivalDbTeam
      ? await reconcileRecentFixtures(
          rivalResultsResponse.data,
          rivalDbTeam.id
        )
      : rivalResultsResponse.data;

  const rival =
    selectWindow(
      reconciledRivalResults,
      rivalExternalId,
      now
    );

  // =====================================================
  // FIXTURES SELECCIONADOS
  // =====================================================

  const fixtures = [
    ...new Map(
      [
        ...barca,
        ...rival,
        next,
      ].map(
        f => [
          f.id,
          f,
        ]
      )
    ).values(),
  ];

  const payload = {
    barcelona:
      barca.map(
        f => f.id
      ),

    rival:
      rival.map(
        f => f.id
      ),

    next:
      next.id,

    barcaName:
      teamName(
        'Barcelona'
      ),

    rivalName:
      teamName(
        rivalTeam.name
      ),

    fixtures: [],
  };

  const selectedKeys =
    new Set();

  const summary = {
    barcelona:
      report(
        barca
      ),

    rival: {
      name:
        rivalTeam.name,

      externalId:
        rivalExternalId,

      ...report(
        rival
      ),
    },

    next: {
      id:
        next.id,

      home:
        next.homeTeam.name,

      away:
        next.awayTeam.name,

      competition:
        next.league.name,

      date:
        next.kickoffUtc,
    },

    /*
     * Estos campos solo aparecen durante
     * la prueba controlada.
     */
    testNext:
      testNextEnabled
        ? {
            enabled:
              true,

            offset:
              TEST_NEXT_OFFSET,

            realNext: {
              id:
                realNext.id,

              home:
                realNext
                  .homeTeam
                  .name,

              away:
                realNext
                  .awayTeam
                  .name,

              competition:
                realNext
                  .league
                  .name,

              date:
                realNext
                  .kickoffUtc,
            },
          }
        : undefined,

    uniqueCompleted:
      fixtures.length -
      1,

    migrationReady,
  };

  // =====================================================
  // ARMAR PAYLOAD
  // =====================================================

  for (
    const f of fixtures
  ) {
    if (
      !official(f)
    ) {
      throw new Error(
        'Amistoso en ventana'
      );
    }

    const yearMatch =
      String(
        f.leagueYear ??
          ''
      ).match(
        /^(\d{4})[/-](\d{2,4})$/u
      );

    if (
      !yearMatch
    ) {
      throw new Error(
        `Temporada desconocida: ${f.leagueYear}`
      );
    }

    const year =
      Number(
        yearMatch[1]
      );

    const equivalentSeasons =
      seasons.filter(
        s =>
          s.anio_inicio ===
            year &&
          s.anio_fin ===
            year + 1
      );

    const label =
      `${year}/${String(
        year + 1
      ).slice(-2)}`;

    const season =
      equivalentSeasons.find(
        s =>
          s.nombre ===
          label
      )?.nombre ??
      equivalentSeasons[0]
        ?.nombre ??
      label;

    const out = {
      external:
        f.id,

      home:
        teamName(
          f.homeTeam.name
        ),

      away:
        teamName(
          f.awayTeam.name
        ),

      competition:
        competitionName(
          f.league.name
        ),

      season,

      year,

      date:
        f.kickoffUtc,

      homeScore:
        number(
          f.homeTeamScore
        ),

      awayScore:
        number(
          f.awayTeamScore
        ),

      status:
        f.matchStatus,

      round:
        f.matchRound ??
        null,

      phase:
        f.stageName ??
        null,

      stadium:
        f.matchStadium ??
        null,

      referee:
        f.matchReferee ??
        null,
    };

    const key =
      identity(out);

    if (
      selectedKeys.has(
        key
      )
    ) {
      throw new Error(
        `Dos IDs externos para el mismo partido: ${key}`
      );
    }

    selectedKeys.add(
      key
    );

    const link =
      links.find(
        l =>
          l.fuente_id ===
            sourceId &&
          String(
            l.external_id
          ) ===
            String(
              f.id
            )
      );

    const matchByKey =
      matches.find(
        m =>
          dbIdentity(
            m
          ) === key
      );

    if (
      link &&
      matchByKey &&
      link.partido_id !==
        matchByKey.id
    ) {
      throw new Error(
        'Conflicto de identidad de partido'
      );
    }

    const match =
      link
        ? matches.find(
            m =>
              m.id ===
              link.partido_id
          )
        : matchByKey;

    // El próximo partido todavía no necesita
    // estadísticas ni eventos.
    if (
      String(f.id) !==
      String(next.id)
    ) {
      const storedStats =
        stats.find(
          s =>
            s.partido_id ===
            match?.id
        );

      const storedEvents =
        events.filter(
          e =>
            e.partido_id ===
            match?.id
        );

      const unchanged =
        link
          ?.firma_enriquecimiento ===
        signature(f);

      const sameScore =
        Boolean(
          match &&
            match.goles_local ===
              out.homeScore &&
            match.goles_visitante ===
              out.awayScore
        );

      const skipStats =
        Boolean(
          (
            unchanged &&
            !!link
              ?.estadisticas_consultadas_at &&
            !!storedStats
          ) ||
            (
              sameScore &&
              completeStats(
                storedStats
              )
            )
        );

      const skipEvents =
        Boolean(
          (
            unchanged &&
            !!link
              ?.eventos_consultados_at
          ) ||
            (
              sameScore &&
              completeEvents(
                storedEvents,
                storedStats,
                match
              )
            )
        );

      avoided +=
        Number(
          skipStats
        ) +
        Number(
          skipEvents
        );

      if (!preview) {
        const [
          statBody,
          eventBody,
        ] =
          await Promise.all([
            skipStats
              ? null
              : api.get(
                  `/fixtures/${f.id}/statistics`
                ),

            skipEvents
              ? null
              : api.get(
                  `/fixtures/${f.id}/events`
                ),
          ]);

        if (
          statBody
        ) {
          out.statistics =
            mapStats(
              statBody
            );
        }

        if (
          eventBody
        ) {
          out.events =
            mapEvents(
              eventBody
            );
        }

        out.signature =
          signature(f);
      }
    }

    payload.fixtures.push(
      out
    );
  }

  // =====================================================
  // PREVIEW
  // =====================================================

  if (preview) {
    console.log(
      JSON.stringify(
        {
          ...summary,

          preview: true,

          goalApiCalls:
            api.calls -
            callsBefore,

          avoided:
            avoided -
            avoidedBefore,

          enrichmentCallsNeeded:
            2 *
              summary.uniqueCompleted -
            (
              avoided -
              avoidedBefore
            ),
        },

        null,
        2
      )
    );

    return;
  }

  // =====================================================
  // IMPORTAR TRANSACCIÓN
  // =====================================================

  const {
    data: saved,
    error,
  } =
    await db.rpc(
      'import_goal_window',
      {
        payload,
      }
    );

  if (error) {
    throw new Error(
      `Transacción cancelada: ${error.code} ${error.message}`
    );
  }

  // =====================================================
  // VERIFICACIÓN
  // =====================================================

  const [
    afterMatches,
    afterLinks,
    afterStats,
    afterEvents,
    membership,
  ] =
    await Promise.all([
      rows(
        'partidos'
      ),

      rows(
        'partido_fuentes'
      ),

      rows(
        'estadisticas_partido'
      ),

      rows(
        'eventos_partido'
      ),

      db
        .from(
          'analisis_partidos'
        )
        .select('*')
        .order(
          'posicion'
        ),
    ]);

  if (
    membership.error
  ) {
    throw new Error(
      'No se pudo verificar la ventana almacenada'
    );
  }

  for (
    const role of [
      'barcelona',
      'rival',
    ]
  ) {
    const stored =
      membership.data.filter(
        x =>
          x.rol ===
          role
      );

    if (
      stored.length !==
        20 ||
      stored.some(
        (
          m,
          i
        ) =>
          m.partido_id !==
          saved.fixtures[
            payload[
              role
            ][i]
          ]
      )
    ) {
      throw new Error(
        'Verificación de ventana fallida'
      );
    }
  }

  const keys =
    afterMatches.map(
      m =>
        [
          new Date(
            m.fecha
          )
            .toISOString()
            .slice(
              0,
              10
            ),

          m.equipo_local_id,

          m.equipo_visitante_id,

          m.competicion_id,
        ].join('|')
    );

  if (
    new Set(keys)
      .size !==
    keys.length
  ) {
    throw new Error(
      'Duplicados tras importación'
    );
  }

  for (
    const old of matches
  ) {
    if (
      !afterMatches.some(
        m =>
          m.id ===
          old.id
      )
    ) {
      throw new Error(
        'Falta partido histórico'
      );
    }
  }

  const result = {
    ...summary,

    goalApiCalls:
      api.calls -
      callsBefore,

    avoided:
      avoided -
      avoidedBefore,

    ...saved,

    totalMatches:
      afterMatches.length,

    totalSources:
      afterLinks.length,

    totalStatistics:
      afterStats.length,

    totalEvents:
      afterEvents.length,

    duplicates: 0,

    verifiedWindows:
      true,
  };

  console.log(
    JSON.stringify(
      result,
      null,
      2
    )
  );

  return result;
}

// =======================================================
// EJECUCIÓN
// =======================================================

async function run() {
  const first =
    await main();

  if (
    !preview &&
    process.argv.includes(
      '--verify-repeat'
    )
  ) {
    const second =
      await main();

    for (
      const key of [
        'totalMatches',
        'totalSources',
        'totalStatistics',
        'totalEvents',
      ]
    ) {
      if (
        first[key] !==
        second[key]
      ) {
        throw new Error(
          `Repetición cambió ${key}`
        );
      }
    }

    /**
     * La segunda ejecución debe ser idempotente:
     *
     * - no debe insertar partidos nuevos;
     * - todos los enriquecimientos ya existentes
     *   deben reutilizarse desde caché;
     * - siempre existen al menos las 3 llamadas base:
     *
     *   Barça results
     *   Barça upcoming
     *   Rival results
     *
     * Puede haber llamadas adicionales de reconciliación
     * para partidos recientes que todavía no aparezcan
     * en /results de GOAL.
     */
    if (
      second.inserted !== 0 ||
      second.goalApiCalls < 3 ||
      second.avoided !==
        second.uniqueCompleted * 2
    ) {
      throw new Error(
        'La repetición no cumplió idempotencia/caché'
      );
    }

    console.log(
      JSON.stringify({
        repeatVerified:
          true,

        totalGoalApiCalls:
          api.calls,

        totalAvoided:
          avoided,
      })
    );
  }
}

run().catch(error => {
  // Nunca imprimir variables de entorno,
  // headers ni secretos.

  const message =
    error instanceof Error
      ? error.message
      : String(error);

  const safeMessage =
    message
      .replaceAll(
        process.env
          .GOAL_API_KEY ??
          '',
        '[REDACTED]'
      )
      .replaceAll(
        process.env
          .SUPABASE_SECRET_KEY ??
          '',
        '[REDACTED]'
      );

  console.error(
    safeMessage
  );

  console.error(
    JSON.stringify({
      goalApiCalls:
        api.calls,

      avoided,
    })
  );

  process.exitCode = 1;
});