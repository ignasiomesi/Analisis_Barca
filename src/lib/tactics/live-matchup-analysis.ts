import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  analyzePlayerEngine,
} from "../players/player-engine";

import {
  buildPlayersSignals,
} from "../players/player-signals";

import {
  buildRecentTacticalRoleProfiles,
} from "./recent-tactical-role";

import {
  selectTacticalSquad,
} from "./squad-selector";

import {
  buildTacticalMatchupEngine,
} from "./matchup-engine";

// =========================================================
// CONFIG
// =========================================================

const SOURCE =
  "api-football";

const MAX_MATCHES =
  20;

const MIN_PLAYER_MINUTES =
  180;

// =========================================================
// ENV
// =========================================================

const SUPABASE_URL =
  process.env
    .NEXT_PUBLIC_SUPABASE_URL ??
  process.env
    .SUPABASE_URL;

const SUPABASE_SECRET_KEY =
  process.env
    .SUPABASE_SECRET_KEY ??
  process.env
    .SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL) {
  throw new Error(
    "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_URL."
  );
}

if (!SUPABASE_SECRET_KEY) {
  throw new Error(
    "Falta SUPABASE_SECRET_KEY."
  );
}

// =========================================================
// SUPABASE
// =========================================================

const supabase =
  createClient(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession:
          false,

        autoRefreshToken:
          false,
      },
    }
  );

// =========================================================
// TIPOS BD
// =========================================================

type TeamRow = {
  id: number;

  nombre?: string | null;

  name?: string | null;
};

type MembershipRow = {
  rol:
    | "barcelona"
    | "rival";

  posicion: number;

  partido_id: number;
};

type MatchRow = {
  id: number;

  fecha: string;

  equipo_local_id:
    number;

  equipo_visitante_id:
    number;
};

type PlayerRow = {
  id: number;

  nombre?: string | null;

  name?: string | null;

  posicion_principal?:
    string | null;
};

type PlayerSourceRow = {
  jugador_id: number;

  external_id:
    string | number | null;
};

type MatchPlayerRow = {
  id: number;

  partido_id: number;

  jugador_id: number;

  equipo_id: number;

  posicion?:
    string | null;

  formation_field?:
    number | null;

  formation_position?:
    number | null;
};

type PlayerStatRow =
  Record<
    string,
    unknown
  > & {
    partido_jugador_id:
      number;
  };

type RoleContext = {
  role:
    | "barcelona"
    | "rival";

  team:
    TeamRow;

  teamId:
    number;

  matches:
    MatchRow[];
};

type TeamData = {
  sourceByPlayer:
    Map<
      number,
      PlayerSourceRow
    >;

  matchPlayers:
    MatchPlayerRow[];

  players:
    PlayerRow[];

  stats:
    PlayerStatRow[];
};

type TacticalObservation = {
  fixtureId:
    string;

  date:
    string;

  playerId:
    string;

  playerName:
    string;

  position:
    string | null;

  formationField:
    number;

  formationPosition:
    number;
};

// =========================================================
// HELPERS
// =========================================================

function asRows<T>(
  value: unknown
): T[] {
  if (
    !Array.isArray(
      value
    )
  ) {
    return [];
  }

  /*
   * Supabase ya validó la respuesta en runtime.
   *
   * Este helper evita que el parser genérico de
   * PostgREST propague GenericStringError cuando
   * usamos los resultados con nuestros tipos locales.
   */
  return value as T[];
}

function normalizeName(
  value: unknown
) {
  return String(
    value ?? ""
  )
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .toLowerCase()
    .replace(
      /[^a-z0-9]+/g,
      " "
    )
    .trim();
}

function numberOrNull(
  value: unknown
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number =
    Number(
      value
    );

  return Number.isFinite(
    number
  )
    ? number
    : null;
}

function booleanOrNull(
  value: unknown
) {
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

function uniqueNumbers(
  values: unknown[]
) {
  return [
    ...new Set(
      values
        .map(
          value =>
            Number(
              value
            )
        )
        .filter(
          Number.isFinite
        )
    ),
  ];
}

function teamName(
  team: TeamRow
) {
  return String(
    team.nombre ??
    team.name ??
    `Equipo ${team.id}`
  );
}

function dateOnly(
  value: string
) {
  return String(
    value
  ).slice(
    0,
    10
  );
}

// =========================================================
// STATS NORMALIZADAS
// =========================================================

function normalizedStats(
  row:
    | PlayerStatRow
    | undefined
) {
  return {
    minutos:
      numberOrNull(
        row?.minutos
      ),

    rating:
      numberOrNull(
        row?.rating
      ),

    goles:
      numberOrNull(
        row?.goles
      ),

    asistencias:
      numberOrNull(
        row?.asistencias
      ),

    tiros:
      numberOrNull(
        row?.tiros
      ),

    tiros_arco:
      numberOrNull(
        row?.tiros_arco
      ),

    tiros_fuera:
      numberOrNull(
        row?.tiros_fuera
      ),

    tiros_bloqueados:
      numberOrNull(
        row?.tiros_bloqueados
      ),

    grandes_ocasiones_creadas:
      numberOrNull(
        row
          ?.grandes_ocasiones_creadas
      ),

    grandes_ocasiones_falladas:
      numberOrNull(
        row
          ?.grandes_ocasiones_falladas
      ),

    ocasiones_creadas:
      numberOrNull(
        row?.ocasiones_creadas
      ),

    pases_clave:
      numberOrNull(
        row?.pases_clave
      ),

    offsides:
      numberOrNull(
        row?.offsides
      ),

    pases:
      numberOrNull(
        row?.pases
      ),

    pases_correctos:
      numberOrNull(
        row?.pases_correctos
      ),

    precision_pases:
      numberOrNull(
        row?.precision_pases
      ),

    pases_ultimo_tercio:
      numberOrNull(
        row
          ?.pases_ultimo_tercio
      ),

    centros:
      numberOrNull(
        row?.centros
      ),

    centros_correctos:
      numberOrNull(
        row?.centros_correctos
      ),

    toques:
      numberOrNull(
        row?.toques
      ),

    posesion_perdida:
      numberOrNull(
        row?.posesion_perdida
      ),

    desposeido:
      numberOrNull(
        row?.desposeido
      ),

    intentos_regate:
      numberOrNull(
        row?.intentos_regate
      ),

    regates_exitosos:
      numberOrNull(
        row?.regates_exitosos
      ),

    superado_regate:
      numberOrNull(
        row?.superado_regate
      ),

    duelos:
      numberOrNull(
        row?.duelos
      ),

    duelos_ganados:
      numberOrNull(
        row?.duelos_ganados
      ),

    duelos_perdidos:
      numberOrNull(
        row?.duelos_perdidos
      ),

    duelos_aereos:
      numberOrNull(
        row?.duelos_aereos
      ),

    duelos_aereos_ganados:
      numberOrNull(
        row
          ?.duelos_aereos_ganados
      ),

    duelos_aereos_perdidos:
      numberOrNull(
        row
          ?.duelos_aereos_perdidos
      ),

    tackles:
      numberOrNull(
        row?.tackles
      ),

    tackles_ganados:
      numberOrNull(
        row?.tackles_ganados
      ),

    intercepciones:
      numberOrNull(
        row?.intercepciones
      ),

    recuperaciones:
      numberOrNull(
        row?.recuperaciones
      ),

    despejes:
      numberOrNull(
        row?.despejes
      ),

    faltas:
      numberOrNull(
        row?.faltas
      ),

    faltas_recibidas:
      numberOrNull(
        row?.faltas_recibidas
      ),

    amarillas:
      numberOrNull(
        row?.amarillas
      ),

    rojas:
      numberOrNull(
        row?.rojas
      ),

    errores_tiro:
      numberOrNull(
        row?.errores_tiro
      ),

    errores_gol:
      numberOrNull(
        row?.errores_gol
      ),

    atajadas:
      numberOrNull(
        row?.atajadas
      ),

    goles_recibidos:
      numberOrNull(
        row?.goles_recibidos
      ),

    remates_palo:
      numberOrNull(
        row?.remates_palo
      ),

    capitan:
      booleanOrNull(
        row?.capitan
      ),
  };
}

// =========================================================
// RAW STATS PLAYER ENGINE
// =========================================================

function engineRawStats(
  normalized:
    ReturnType<
      typeof normalizedStats
    >
) {
  const raw:
    Record<
      string,
      unknown
    > = {};

  function add(
    key: string,
    value: unknown
  ) {
    if (
      value !== null &&
      value !== undefined
    ) {
      raw[key] =
        value;
    }
  }

  add(
    "minutes-played",
    normalized.minutos
  );

  add(
    "rating",
    normalized.rating
  );

  add(
    "goals",
    normalized.goles
  );

  add(
    "assists",
    normalized.asistencias
  );

  add(
    "shots-total",
    normalized.tiros
  );

  add(
    "shots-on-target",
    normalized.tiros_arco
  );

  add(
    "shots-off-target",
    normalized.tiros_fuera
  );

  add(
    "shots-blocked",
    normalized.tiros_bloqueados
  );

  add(
    "blocked-shots",
    normalized.tiros_bloqueados
  );

  add(
    "big-chances-created",
    normalized
      .grandes_ocasiones_creadas
  );

  add(
    "big-chances-missed",
    normalized
      .grandes_ocasiones_falladas
  );

  add(
    "chances-created",
    normalized.ocasiones_creadas
  );

  add(
    "key-passes",
    normalized.pases_clave
  );

  add(
    "offsides",
    normalized.offsides
  );

  add(
    "passes",
    normalized.pases
  );

  add(
    "accurate-passes",
    normalized.pases_correctos
  );

  add(
    "accurate-passes-percentage",
    normalized.precision_pases
  );

  add(
    "final-third-passes",
    normalized
      .pases_ultimo_tercio
  );

  add(
    "total-crosses",
    normalized.centros
  );

  add(
    "accurate-crosses",
    normalized.centros_correctos
  );

  add(
    "touches",
    normalized.toques
  );

  add(
    "possession-lost",
    normalized.posesion_perdida
  );

  add(
    "dispossessed",
    normalized.desposeido
  );

  add(
    "dribble-attempts",
    normalized.intentos_regate
  );

  add(
    "successful-dribbles",
    normalized.regates_exitosos
  );

  add(
    "dribbled-past",
    normalized.superado_regate
  );

  add(
    "total-duels",
    normalized.duelos
  );

  add(
    "duels-won",
    normalized.duelos_ganados
  );

  add(
    "duels-lost",
    normalized.duelos_perdidos
  );

  add(
    "aerials",
    normalized.duelos_aereos
  );

  add(
    "aerials-won",
    normalized
      .duelos_aereos_ganados
  );

  add(
    "aeriels-won",
    normalized
      .duelos_aereos_ganados
  );

  add(
    "aerials-lost",
    normalized
      .duelos_aereos_perdidos
  );

  add(
    "aeriels-lost",
    normalized
      .duelos_aereos_perdidos
  );

  add(
    "tackles",
    normalized.tackles
  );

  add(
    "tackles-won",
    normalized.tackles_ganados
  );

  add(
    "interceptions",
    normalized.intercepciones
  );

  add(
    "ball-recovery",
    normalized.recuperaciones
  );

  add(
    "clearances",
    normalized.despejes
  );

  add(
    "fouls",
    normalized.faltas
  );

  add(
    "fouls-drawn",
    normalized.faltas_recibidas
  );

  add(
    "yellowcards",
    normalized.amarillas
  );

  add(
    "yellow-cards",
    normalized.amarillas
  );

  add(
    "redcards",
    normalized.rojas
  );

  add(
    "red-cards",
    normalized.rojas
  );

  add(
    "error-lead-to-shot",
    normalized.errores_tiro
  );

  add(
    "error-lead-to-goal",
    normalized.errores_gol
  );

  add(
    "saves",
    normalized.atajadas
  );

  add(
    "goalkeeper-goals-conceded",
    normalized.goles_recibidos
  );

  add(
    "hit-woodwork",
    normalized.remates_palo
  );

  add(
    "captain",
    normalized.capitan
  );

  return raw;
}

// =========================================================
// EQUIPOS
// =========================================================

async function loadTeams() {
  const {
    data,
    error,
  } =
    await supabase
      .from(
        "equipos"
      )
      .select(
        "id,nombre"
      );

  if (error) {
    throw new Error(
      `equipos: ${error.message}`
    );
  }

  return asRows<TeamRow>(
    data
  );
}

function findBarcelona(
  teams: TeamRow[]
) {
  const exact =
    teams.find(
      team => {
        const name =
          normalizeName(
            team.nombre ??
            team.name
          );

        return (
          name ===
            "barcelona" ||
          name ===
            "fc barcelona"
        );
      }
    );

  if (exact) {
    return exact;
  }

  return (
    teams.find(
      team =>
        normalizeName(
          team.nombre ??
          team.name
        ).includes(
          "barcelona"
        )
    ) ??
    null
  );
}

// =========================================================
// VENTANA DEL EQUIPO
// =========================================================

async function loadRoleContext({
  role,
  barcaId,
  teams,
}: {
  role:
    | "barcelona"
    | "rival";

  barcaId:
    number;

  teams:
    TeamRow[];
}): Promise<RoleContext> {
  const {
    data:
      membershipData,
    error:
      membershipError,
  } =
    await supabase
      .from(
        "analisis_partidos"
      )
      .select(
        "rol,posicion,partido_id"
      )
      .eq(
        "rol",
        role
      )
      .order(
        "posicion",
        {
          ascending:
            true,
        }
      )
      .limit(
        MAX_MATCHES
      );

  if (
    membershipError
  ) {
    throw new Error(
      `analisis_partidos ${role}: ${membershipError.message}`
    );
  }

  const membership =
    asRows<MembershipRow>(
      membershipData
    );

  if (
    membership.length ===
    0
  ) {
    throw new Error(
      `No existe ventana ${role}.`
    );
  }

  const matchIds =
    uniqueNumbers(
      membership.map(
        item =>
          item.partido_id
      )
    );

  const {
    data:
      matchData,
    error:
      matchError,
  } =
    await supabase
      .from(
        "partidos"
      )
      .select(
        "id,fecha,equipo_local_id,equipo_visitante_id"
      )
      .in(
        "id",
        matchIds
      );

  if (
    matchError
  ) {
    throw new Error(
      `partidos ${role}: ${matchError.message}`
    );
  }

  const matches =
    asRows<MatchRow>(
      matchData
    );

  const matchById =
    new Map<
      number,
      MatchRow
    >(
      matches.map(
        match => [
          Number(
            match.id
          ),
          match,
        ]
      )
    );

  const orderedMatches:
    MatchRow[] =
    [];

  for (
    const membershipRow
    of membership
  ) {
    const match =
      matchById.get(
        Number(
          membershipRow
            .partido_id
        )
      );

    if (match) {
      orderedMatches.push(
        match
      );
    }
  }

  if (
    orderedMatches.length !==
    membership.length
  ) {
    throw new Error(
      `Ventana ${role} incompleta: ${orderedMatches.length}/${membership.length}.`
    );
  }

  let targetTeamId =
    barcaId;

  // =======================================================
  // DETECTAR RIVAL
  // =======================================================

  if (
    role ===
    "rival"
  ) {
    const counts =
      new Map<
        number,
        number
      >();

    for (
      const match
      of orderedMatches
    ) {
      const ids = [
        Number(
          match.equipo_local_id
        ),

        Number(
          match.equipo_visitante_id
        ),
      ];

      for (
        const id
        of ids
      ) {
        if (
          id ===
          barcaId
        ) {
          continue;
        }

        counts.set(
          id,
          (
            counts.get(
              id
            ) ??
            0
          ) + 1
        );
      }
    }

    const detected =
      [
        ...counts.entries(),
      ].sort(
        (a, b) =>
          b[1] -
          a[1]
      )[0];

    if (!detected) {
      throw new Error(
        "No pude detectar el rival actual."
      );
    }

    targetTeamId =
      detected[0];
  }

  const team =
    teams.find(
      item =>
        Number(
          item.id
        ) ===
        Number(
          targetTeamId
        )
    );

  if (!team) {
    throw new Error(
      `No existe equipo ${targetTeamId}.`
    );
  }

  // =======================================================
  // VALIDACIÓN
  // =======================================================

  for (
    const match
    of orderedMatches
  ) {
    const containsTeam =
      Number(
        match.equipo_local_id
      ) ===
        targetTeamId ||
      Number(
        match.equipo_visitante_id
      ) ===
        targetTeamId;

    if (!containsTeam) {
      throw new Error(
        `El partido ${match.id} no pertenece a ${teamName(team)}.`
      );
    }
  }

  return {
    role,
    team,

    teamId:
      targetTeamId,

    matches:
      orderedMatches,
  };
}

// =========================================================
// DATA DEL EQUIPO
// =========================================================

async function loadTeamData({
  teamId,
  matches,
}: {
  teamId:
    number;

  matches:
    MatchRow[];
}): Promise<TeamData> {
  const matchIds =
    uniqueNumbers(
      matches.map(
        match =>
          match.id
      )
    );

  const [
    sourcesResult,
    matchPlayersResult,
    playersResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "jugador_fuentes"
        )
        .select(
          "jugador_id,external_id"
        )
        .eq(
          "fuente",
          SOURCE
        ),

      supabase
        .from(
          "partido_jugadores"
        )
        .select(
          "id,partido_id,jugador_id,equipo_id,posicion,formation_field,formation_position"
        )
        .in(
          "partido_id",
          matchIds
        )
        .eq(
          "equipo_id",
          teamId
        ),

      supabase
        .from(
          "jugadores"
        )
        .select(
          "id,nombre,posicion_principal"
        ),
    ]);

  if (
    sourcesResult.error
  ) {
    throw new Error(
      `jugador_fuentes: ${sourcesResult.error.message}`
    );
  }

  if (
    matchPlayersResult.error
  ) {
    throw new Error(
      `partido_jugadores: ${matchPlayersResult.error.message}`
    );
  }

  if (
    playersResult.error
  ) {
    throw new Error(
      `jugadores: ${playersResult.error.message}`
    );
  }

  const sources =
    asRows<PlayerSourceRow>(
      sourcesResult.data
    );

  const allMatchPlayers =
    asRows<MatchPlayerRow>(
      matchPlayersResult.data
    );

  const players =
    asRows<PlayerRow>(
      playersResult.data
    );

  const sourceByPlayer =
    new Map<
      number,
      PlayerSourceRow
    >(
      sources.map(
        source => [
          Number(
            source.jugador_id
          ),
          source,
        ]
      )
    );

  /*
   * Solo jugadores cuya identidad está
   * enlazada a API-Football.
   */
  const matchPlayers =
    allMatchPlayers.filter(
      row =>
        sourceByPlayer.has(
          Number(
            row.jugador_id
          )
        )
    );

  const matchPlayerIds =
    uniqueNumbers(
      matchPlayers.map(
        row =>
          row.id
      )
    );

  let stats:
    PlayerStatRow[] =
    [];

  if (
    matchPlayerIds.length >
    0
  ) {
    const {
      data,
      error,
    } =
      await supabase
        .from(
          "estadisticas_jugador_partido"
        )
        .select("*")
        .in(
          "partido_jugador_id",
          matchPlayerIds
        );

    if (error) {
      throw new Error(
        `estadisticas_jugador_partido: ${error.message}`
      );
    }

    stats =
      asRows<PlayerStatRow>(
        data
      );
  }

  return {
    sourceByPlayer,
    matchPlayers,
    players,
    stats,
  };
}

// =========================================================
// PLAYER ENGINE RECORDS
// =========================================================

function buildPlayerRecords({
  matches,
  data,
}: {
  matches:
    MatchRow[];

  data:
    TeamData;
}) {
  const matchById =
    new Map<
      number,
      MatchRow
    >(
      matches.map(
        match => [
          Number(
            match.id
          ),
          match,
        ]
      )
    );

  const playerById =
    new Map<
      number,
      PlayerRow
    >(
      data.players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const statsByMatchPlayer =
    new Map<
      number,
      PlayerStatRow
    >(
      data.stats.map(
        stat => [
          Number(
            stat
              .partido_jugador_id
          ),
          stat,
        ]
      )
    );

  const records = [];

  let missingPlayers =
    0;

  let missingStats =
    0;

  for (
    const matchPlayer
    of data.matchPlayers
  ) {
    const match =
      matchById.get(
        Number(
          matchPlayer.partido_id
        )
      );

    const player =
      playerById.get(
        Number(
          matchPlayer.jugador_id
        )
      );

    const source =
      data.sourceByPlayer.get(
        Number(
          matchPlayer.jugador_id
        )
      );

    const statRow =
      statsByMatchPlayer.get(
        Number(
          matchPlayer.id
        )
      );

    if (!match) {
      continue;
    }

    if (!player) {
      missingPlayers +=
        1;

      continue;
    }

    if (!source) {
      continue;
    }

    if (!statRow) {
      missingStats +=
        1;
    }

    const stats =
      normalizedStats(
        statRow
      );

    const externalId =
      String(
        source.external_id ??
        matchPlayer.jugador_id
      );

    records.push({
      fixtureId:
        String(
          match.id
        ),

      date:
        String(
          match.fecha
        ),

      playerId:
        externalId,

      playerName:
        String(
          player.nombre ??
          player.name ??
          `Jugador ${externalId}`
        ).trim(),

      position:
        matchPlayer.posicion ??
        player.posicion_principal ??
        null,

      minutes:
        stats.minutos,

      stats,

      rawStats:
        engineRawStats(
          stats
        ),
    });
  }

  return {
    records,
    missingPlayers,
    missingStats,
  };
}

// =========================================================
// ROLES TÁCTICOS
// =========================================================

function buildTacticalProfiles({
  matches,
  data,
}: {
  matches:
    MatchRow[];

  data:
    TeamData;
}) {
  const matchIdSet =
    new Set(
      matches.map(
        match =>
          Number(
            match.id
          )
      )
    );

  const dateByMatchId =
    new Map<
      number,
      string
    >(
      matches.map(
        match => [
          Number(
            match.id
          ),

          String(
            match.fecha
          ),
        ]
      )
    );

  const playerById =
    new Map<
      number,
      PlayerRow
    >(
      data.players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const observations:
    TacticalObservation[] =
    [];

  let missingMappings =
    0;

  for (
    const row
    of data.matchPlayers
  ) {
    const matchId =
      Number(
        row.partido_id
      );

    if (
      !matchIdSet.has(
        matchId
      )
    ) {
      continue;
    }

    /*
     * Solo titularidades donde existe
     * información real de grid.
     */
    if (
      row.formation_field ===
        null ||
      row.formation_field ===
        undefined ||
      row.formation_position ===
        null ||
      row.formation_position ===
        undefined
    ) {
      continue;
    }

    const localPlayerId =
      Number(
        row.jugador_id
      );

    const source =
      data.sourceByPlayer.get(
        localPlayerId
      );

    const player =
      playerById.get(
        localPlayerId
      );

    if (
      !source ||
      !player ||
      source.external_id ===
        null ||
      source.external_id ===
        undefined
    ) {
      missingMappings +=
        1;

      continue;
    }

    /*
     * Map.get() puede devolver undefined.
     *
     * TacticalRoleObservation exige una
     * fecha string real, por lo tanto no
     * inventamos ninguna fecha.
     */
    const matchDate =
      dateByMatchId.get(
        matchId
      );

    if (!matchDate) {
      continue;
    }

    observations.push({
      fixtureId:
        String(
          matchId
        ),

      date:
        matchDate,

      playerId:
        String(
          source.external_id
        ),

      playerName:
        String(
          player.nombre ??
          player.name ??
          source.external_id
        ),

      position:
        row.posicion ??
        null,

      formationField:
        Number(
          row.formation_field
        ),

      formationPosition:
        Number(
          row.formation_position
        ),
    });
  }

  const profiles =
    buildRecentTacticalRoleProfiles(
      observations
    );

  /*
   * Player Engine, Signals, Squad Selector
   * y Matchup Engine trabajan todos con
   * API-Football external player ID.
   */
  const roleOverrides =
    Object.fromEntries(
      profiles
        .filter(
          profile =>
            profile.role !==
            "unknown"
        )
        .map(
          profile => [
            String(
              profile.player.id
            ),

            profile.role,
          ]
        )
    );

  return {
    observations,
    profiles,
    roleOverrides,
    missingMappings,
  };
}

// =========================================================
// PIPELINE COMPLETO DEL EQUIPO
// =========================================================

async function buildTeam({
  context,
}: {
  context:
    RoleContext;
}) {
  const data =
    await loadTeamData({
      teamId:
        context.teamId,

      matches:
        context.matches,
    });

  const recordResult =
    buildPlayerRecords({
      matches:
        context.matches,

      data,
    });

  if (
    recordResult
      .records
      .length ===
    0
  ) {
    throw new Error(
      `No existen Player Records para ${teamName(context.team)}.`
    );
  }

  // =======================================================
  // PLAYER ENGINE
  // =======================================================

  const engine =
    analyzePlayerEngine(
      recordResult.records
    );

  // =======================================================
  // PLAYER SIGNALS
  // =======================================================

  const allSignals =
    buildPlayersSignals(
      engine.players
    );

  // =======================================================
  // TACTICAL ROLES
  // =======================================================

  const tactical =
    buildTacticalProfiles({
      matches:
        context.matches,

      data,
    });

  // =======================================================
  // SQUAD SELECTOR
  // =======================================================

  const squad =
    selectTacticalSquad(
      engine.players,
      allSignals,
      {
        minMinutes20:
          MIN_PLAYER_MINUTES,

        requireRecentPresence:
          true,

        roleOverrides:
          tactical.roleOverrides,
      }
    );

  const tacticalMatchIds =
    new Set(
      tactical
        .observations
        .map(
          observation =>
            observation.fixtureId
        )
    );

  return {
    id:
      String(
        context.teamId
      ),

    name:
      teamName(
        context.team
      ),

    fixturesCount:
      context
        .matches
        .length,

    observations:
      recordResult
        .records
        .length,

    /*
     * Registros individuales partido a partido.
     *
     * Se exponen para poder analizar directamente
     * un fixture concreto, por ejemplo:
     *
     * - protagonistas del último partido
     * - goles
     * - asistencias
     * - rating
     * - creación
     * - duelos
     * - recuperaciones
     */
    records:
      recordResult
        .records,

    playersDetected:
      engine
        .players
        .length,

    playersSelected:
      squad
        .totalSelected,

    players:
      squad
        .selectedPlayers,

    signals:
      squad
        .selectedSignals,

    selectedRoles:
      squad
        .selectedRoles,

    allPlayers:
      engine.players,

    allSignals,

    tactical: {
      matches:
        tacticalMatchIds.size,

      observations:
        tactical
          .observations
          .length,

      profiles:
        tactical
          .profiles
          .length,

      missingMappings:
        tactical
          .missingMappings,
    },

    missing: {
      players:
        recordResult
          .missingPlayers,

      stats:
        recordResult
          .missingStats,
    },

    matches:
      context.matches,
  };
}

// =========================================================
// RANGO DE FECHAS
// =========================================================

function buildRange(
  matches:
    MatchRow[]
) {
  const values =
    matches
      .map(
        match => ({
          raw:
            match.fecha,

          time:
            new Date(
              match.fecha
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
        (a, b) =>
          a.time -
          b.time
      );

  if (
    values.length ===
    0
  ) {
    return {
      start:
        "N/D",

      end:
        "N/D",
    };
  }

  const first =
    values[0];

  const last =
    values[
      values.length -
      1
    ];

  if (
    !first ||
    !last
  ) {
    return {
      start:
        "N/D",

      end:
        "N/D",
    };
  }

  return {
    start:
      dateOnly(
        first.raw
      ),

    end:
      dateOnly(
        last.raw
      ),
  };
}

// =========================================================
// API PÚBLICA
// =========================================================

export async function getLiveTacticalAnalysis() {
  // =======================================================
  // EQUIPOS
  // =======================================================

  const teams =
    await loadTeams();

  const barcelona =
    findBarcelona(
      teams
    );

  if (!barcelona) {
    throw new Error(
      "No encontré Barcelona en la tabla equipos."
    );
  }

  const barcaId =
    Number(
      barcelona.id
    );

  // =======================================================
  // VENTANAS
  // =======================================================

  const [
    barcelonaContext,
    rivalContext,
  ] =
    await Promise.all([
      loadRoleContext({
        role:
          "barcelona",

        barcaId,

        teams,
      }),

      loadRoleContext({
        role:
          "rival",

        barcaId,

        teams,
      }),
    ]);

  // =======================================================
  // PIPELINES
  // =======================================================

  const [
    analyzedA,
    analyzedB,
  ] =
    await Promise.all([
      buildTeam({
        context:
          barcelonaContext,
      }),

      buildTeam({
        context:
          rivalContext,
      }),
    ]);

  // =======================================================
  // MATCHUP ENGINE
  // =======================================================

  const matchupEngine =
    buildTacticalMatchupEngine(
      {
        id:
          analyzedA.id,

        name:
          analyzedA.name,

        players:
          analyzedA.signals,

        roleOverrides:
          analyzedA
            .selectedRoles,
      },

      {
        id:
          analyzedB.id,

        name:
          analyzedB.name,

        players:
          analyzedB.signals,

        roleOverrides:
          analyzedB
            .selectedRoles,
      }
    );

  // =======================================================
  // CALIDAD
  // =======================================================

  const sufficient =
    matchupEngine
      .matchups
      .filter(
        matchup =>
          matchup
            .dataQuality
            .status ===
          "sufficient"
      );

  const limited =
    matchupEngine
      .matchups
      .filter(
        matchup =>
          matchup
            .dataQuality
            .status ===
          "limited"
      );

  const unavailable =
    matchupEngine
      .matchups
      .filter(
        matchup =>
          matchup
            .dataQuality
            .status ===
          "unavailable"
      );

  const range =
    buildRange([
      ...analyzedA.matches,
      ...analyzedB.matches,
    ]);

  // =======================================================
  // OUTPUT PARA /TACTICA
  // =======================================================

  return {
    generatedAt:
      new Date()
        .toISOString(),

    range,

    teamA: {
      id:
        analyzedA.id,

      name:
        analyzedA.name,

      fixtures:
        analyzedA
          .fixturesCount,

      observations:
        analyzedA
          .observations,

      /*
       * Datos individuales de cada jugador
       * en cada fixture de la ventana.
       */
      records:
        analyzedA
          .records,

      playersDetected:
        analyzedA
          .playersDetected,

      playersSelected:
        analyzedA
          .playersSelected,

      players:
        analyzedA
          .players,

      signals:
        analyzedA
          .signals,

      selectedRoles:
        analyzedA
          .selectedRoles,

      tacticalCoverage: {
        matches:
          analyzedA
            .tactical
            .matches,

        starterObservations:
          analyzedA
            .tactical
            .observations,

        profiles:
          analyzedA
            .tactical
            .profiles,
      },
    },

    teamB: {
      id:
        analyzedB.id,

      name:
        analyzedB.name,

      fixtures:
        analyzedB
          .fixturesCount,

      observations:
        analyzedB
          .observations,

      /*
       * Datos individuales de cada jugador
       * en cada fixture de la ventana.
       */
      records:
        analyzedB
          .records,

      playersDetected:
        analyzedB
          .playersDetected,

      playersSelected:
        analyzedB
          .playersSelected,

      players:
        analyzedB
          .players,

      signals:
        analyzedB
          .signals,

      selectedRoles:
        analyzedB
          .selectedRoles,

      tacticalCoverage: {
        matches:
          analyzedB
            .tactical
            .matches,

        starterObservations:
          analyzedB
            .tactical
            .observations,

        profiles:
          analyzedB
            .tactical
            .profiles,
      },
    },

    matchups: {
      total:
        matchupEngine
          .matchups
          .length,

      sufficient:
        sufficient.length,

      limited:
        limited.length,

      unavailable:
        unavailable.length,

      items:
        matchupEngine
          .matchups,
    },

    methodology: {
      ...matchupEngine
        .methodology,

      playerSource:
        SOURCE,

      squadSelection:
        "Actividad reciente; no utiliza scoring de rendimiento.",

      tacticalRoles:
        "Roles derivados de grids recientes cuando existe cobertura.",

      externalCalls:
        false,
    },
  };
}