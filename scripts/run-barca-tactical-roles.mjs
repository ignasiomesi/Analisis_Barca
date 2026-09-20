import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
} from "./lib/goal-api.mjs";

import {
  buildRecentTacticalRoleProfiles,
} from "../src/lib/tactics/recent-tactical-role.ts";

loadEnv();

// =========================================================
// ENV
// =========================================================

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.SUPABASE_URL;

const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL) {
  throw new Error(
    "Falta SUPABASE_URL."
  );
}

if (!SUPABASE_SECRET_KEY) {
  throw new Error(
    "Falta SUPABASE_SECRET_KEY."
  );
}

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

const SOURCE =
  "api-football";

// =========================================================
// ARGUMENTOS
// =========================================================

function getArg(
  name
) {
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

const requestedRole =
  getArg("role") ??
  "barcelona";

if (
  requestedRole !==
    "barcelona" &&
  requestedRole !==
    "rival"
) {
  throw new Error(
    "--role debe ser barcelona o rival"
  );
}

// =========================================================
// HELPERS
// =========================================================

function normalizeText(
  value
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

function findBarcelona(
  teams
) {
  return (
    teams.find(
      team => {
        const name =
          normalizeText(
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
    ) ??
    teams.find(
      team =>
        normalizeText(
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
// MAIN
// =========================================================

try {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "TACTICAL ROLE PROFILES"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Rol ventana: ${requestedRole}`
  );

  // =======================================================
  // VENTANA + EQUIPOS
  // =======================================================

  const [
    membershipResult,
    teamsResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "analisis_partidos"
        )
        .select("*")
        .eq(
          "rol",
          requestedRole
        )
        .order(
          "posicion",
          {
            ascending:
              true,
          }
        ),

      supabase
        .from(
          "equipos"
        )
        .select("*"),
    ]);

  if (
    membershipResult.error
  ) {
    throw new Error(
      membershipResult
        .error
        .message
    );
  }

  if (
    teamsResult.error
  ) {
    throw new Error(
      teamsResult
        .error
        .message
    );
  }

  const membership =
    membershipResult.data ??
    [];

  const teams =
    teamsResult.data ??
    [];

  if (
    membership.length ===
    0
  ) {
    throw new Error(
      `No existen partidos para rol=${requestedRole}.`
    );
  }

  const partidoIds =
    membership.map(
      row =>
        Number(
          row.partido_id
        )
    );

  // =======================================================
  // PARTIDOS
  // =======================================================

  const {
    data: matches,
    error: matchesError,
  } =
    await supabase
      .from(
        "partidos"
      )
      .select(
        [
          "id",
          "fecha",
          "equipo_local_id",
          "equipo_visitante_id",
        ].join(", ")
      )
      .in(
        "id",
        partidoIds
      );

  if (
    matchesError
  ) {
    throw new Error(
      matchesError.message
    );
  }

  const matchRows =
    matches ??
    [];

  const matchById =
    new Map(
      matchRows.map(
        match => [
          Number(
            match.id
          ),
          match,
        ]
      )
    );

  // =======================================================
  // BARCELONA
  // =======================================================

  const barca =
    findBarcelona(
      teams
    );

  if (!barca) {
    throw new Error(
      "No encontré Barcelona."
    );
  }

  const barcaId =
    Number(
      barca.id
    );

  // =======================================================
  // EQUIPO OBJETIVO
  // =======================================================

  let targetTeamId =
    barcaId;

  if (
    requestedRole ===
    "rival"
  ) {
    const counts =
      new Map();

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

      if (!match) {
        continue;
      }

      for (
        const teamId
        of [
          Number(
            match
              .equipo_local_id
          ),
          Number(
            match
              .equipo_visitante_id
          ),
        ]
      ) {
        if (
          teamId ===
          barcaId
        ) {
          continue;
        }

        counts.set(
          teamId,
          (
            counts.get(
              teamId
            ) ??
            0
          ) + 1
        );
      }
    }

    const rivalEntry =
      [
        ...counts.entries(),
      ].sort(
        (a, b) =>
          b[1] -
          a[1]
      )[0];

    if (!rivalEntry) {
      throw new Error(
        "No pude detectar el rival actual."
      );
    }

    targetTeamId =
      Number(
        rivalEntry[0]
      );
  }

  const targetTeam =
    teams.find(
      team =>
        Number(
          team.id
        ) ===
        targetTeamId
    );

  if (!targetTeam) {
    throw new Error(
      `No existe equipo local ${targetTeamId}.`
    );
  }

  const targetTeamName =
    String(
      targetTeam.nombre ??
      targetTeam.name ??
      `Equipo ${targetTeamId}`
    );

  console.log(
    `Equipo: ${targetTeamName}`
  );

  console.log(
    `Equipo ID: ${targetTeamId}`
  );

  console.log(
    `Partidos en ventana: ${membership.length}`
  );

  // =======================================================
  // JUGADORES + SOURCES + GRIDS
  // =======================================================

  const [
    playersResult,
    sourcesResult,
    matchPlayersResult,
  ] =
    await Promise.all([
      supabase
        .from(
          "jugadores"
        )
        .select(
          "id, nombre"
        ),

      supabase
        .from(
          "jugador_fuentes"
        )
        .select(
          "jugador_id, external_id"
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
          [
            "partido_id",
            "jugador_id",
            "equipo_id",
            "posicion",
            "formation_field",
            "formation_position",
          ].join(", ")
        )
        .eq(
          "equipo_id",
          targetTeamId
        )
        .in(
          "partido_id",
          partidoIds
        )
        .not(
          "formation_field",
          "is",
          null
        )
        .not(
          "formation_position",
          "is",
          null
        ),
    ]);

  if (
    playersResult.error
  ) {
    throw new Error(
      playersResult
        .error
        .message
    );
  }

  if (
    sourcesResult.error
  ) {
    throw new Error(
      sourcesResult
        .error
        .message
    );
  }

  if (
    matchPlayersResult.error
  ) {
    throw new Error(
      matchPlayersResult
        .error
        .message
    );
  }

  const players =
    playersResult.data ??
    [];

  const sources =
    sourcesResult.data ??
    [];

  const matchPlayers =
    matchPlayersResult.data ??
    [];

  // =======================================================
  // MAPAS
  // =======================================================

  const playerById =
    new Map(
      players.map(
        player => [
          Number(
            player.id
          ),
          player,
        ]
      )
    );

  const externalByPlayerId =
    new Map(
      sources.map(
        source => [
          Number(
            source.jugador_id
          ),
          String(
            source.external_id
          ),
        ]
      )
    );

  const dateByMatchId =
    new Map(
      matchRows.map(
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

  // =======================================================
  // COBERTURA GRID
  // =======================================================

  const gridMatchIds =
    [
      ...new Set(
        matchPlayers.map(
          row =>
            Number(
              row.partido_id
            )
        )
      ),
    ];

  console.log(
    `Partidos con grid: ${gridMatchIds.length}`
  );

  // =======================================================
  // OBSERVACIONES
  // =======================================================

  let missingMappings =
    0;

  const observations =
    [];

  for (
    const row
    of matchPlayers
  ) {
    const localPlayerId =
      Number(
        row.jugador_id
      );

    const externalId =
      externalByPlayerId.get(
        localPlayerId
      );

    const player =
      playerById.get(
        localPlayerId
      );

    if (
      !externalId ||
      !player
    ) {
      missingMappings +=
        1;

      continue;
    }

    const matchDate =
      dateByMatchId.get(
        Number(
          row.partido_id
        )
      );

    if (!matchDate) {
      continue;
    }

    observations.push({
      fixtureId:
        String(
          row.partido_id
        ),

      date:
        matchDate,

      /*
       * IMPORTANTE:
       * usamos el ID externo API-Football,
       * porque Player Engine / Signals usan
       * este mismo dominio de identidad.
       */
      playerId:
        externalId,

      playerName:
        player.nombre,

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

  // =======================================================
  // RECENT TACTICAL ROLE
  // =======================================================

  const profiles =
    buildRecentTacticalRoleProfiles(
      observations
    );

  // =======================================================
  // ROLE OVERRIDES
  // =======================================================

  const roleOverrides =
    {};

  for (
    const profile
    of profiles
  ) {
    if (
      profile.role ===
      "unknown"
    ) {
      continue;
    }

    roleOverrides[
      String(
        profile.player.id
      )
    ] =
      profile.role;
  }

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "COBERTURA"
  );

  console.log(
    "========================================"
  );

  console.log(
    `Partidos ventana: ${membership.length}`
  );

  console.log(
    `Partidos con grid: ${gridMatchIds.length}`
  );

  console.log(
    `Titularidades con grid: ${observations.length}`
  );

  console.log(
    `Jugadores con perfil táctico: ${profiles.length}`
  );

  console.log(
    `Mappings faltantes: ${missingMappings}`
  );

  console.log(
    `Role overrides: ${Object.keys(roleOverrides).length}`
  );

  // =======================================================
  // PERFILES
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "ROLES TÁCTICOS"
  );

  console.log(
    "========================================"
  );

  const roleTotals =
    {};

  for (
    const profile
    of profiles
  ) {
    roleTotals[
      profile.role
    ] =
      (
        roleTotals[
          profile.role
        ] ??
        0
      ) + 1;

    console.log("");

    console.log(
      "----------------------------------------"
    );

    console.log(
      profile.player.name
    );

    console.log(
      `API-Football ID: ${profile.player.id}`
    );

    console.log(
      `Rol reciente: ${profile.role}`
    );

    console.log(
      `Titularidades clasificadas: ${profile.classifiedStarts}/${profile.totalStarterObservations}`
    );

    console.log(
      "Distribución:"
    );

    for (
      const item
      of profile.distribution
    ) {
      console.log(
        `  ${item.role}: ${item.starts} · última ${item.lastSeen}`
      );
    }
  }

  // =======================================================
  // RESUMEN POR ROL
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "RESUMEN POR ROL"
  );

  console.log(
    "========================================"
  );

  console.table(
    Object.entries(
      roleTotals
    ).map(
      ([
        role,
        jugadores,
      ]) => ({
        role,
        jugadores,
      })
    )
  );

  const unknown =
    profiles.filter(
      profile =>
        profile.role ===
        "unknown"
    );

  console.log(
    `Roles unknown: ${unknown.length}`
  );

  // =======================================================
  // OVERRIDES
  // =======================================================

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "ROLE OVERRIDES"
  );

  console.log(
    "========================================"
  );

  console.table(
    profiles
      .filter(
        profile =>
          profile.role !==
          "unknown"
      )
      .map(
        profile => ({
          id:
            profile.player.id,

          jugador:
            profile.player.name,

          rol:
            profile.role,

          titularidades:
            profile.classifiedStarts,
        })
      )
  );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "TACTICAL ROLES DESDE SUPABASE ✅"
  );

  console.log(
    "========================================"
  );

  console.log("");

  console.log(
    "GOAL calls: 0"
  );

  console.log(
    "TheSportsDB calls: 0"
  );

  console.log(
    "API-Football calls: 0"
  );

  console.log(
    "Supabase writes: 0"
  );

  console.log("");

  console.log(
    "No se modificó ningún dato."
  );
} catch (
  error
) {
  console.error("");

  console.error(
    error instanceof Error
      ? error.message
      : "Error desconocido"
  );

  process.exitCode =
    1;
}