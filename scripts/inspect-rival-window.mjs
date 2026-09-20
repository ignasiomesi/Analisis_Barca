import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadEnv,
} from "./lib/goal-api.mjs";

loadEnv();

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
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

const SOURCE =
  "api-football";

try {
  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "INSPECCIÓN · RIVAL ACTUAL"
  );

  console.log(
    "========================================"
  );

  // =======================================================
  // EQUIPOS
  // =======================================================

  const {
    data: teams,
    error: teamsError,
  } =
    await supabase
      .from("equipos")
      .select("*");

  if (teamsError) {
    throw new Error(
      teamsError.message
    );
  }

  const teamById =
    new Map(
      (teams ?? []).map(
        team => [
          Number(team.id),
          team,
        ]
      )
    );

  const barca =
    (teams ?? []).find(
      team =>
        String(
          team.nombre ??
          team.name ??
          ""
        )
          .toLowerCase()
          .includes(
            "barcelona"
          )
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
  // VENTANA RIVAL
  // =======================================================

  const {
    data: membership,
    error: membershipError,
  } =
    await supabase
      .from(
        "analisis_partidos"
      )
      .select("*")
      .eq(
        "rol",
        "rival"
      )
      .order(
        "posicion",
        {
          ascending: true,
        }
      );

  if (membershipError) {
    throw new Error(
      membershipError.message
    );
  }

  if (
    !membership ||
    membership.length === 0
  ) {
    throw new Error(
      "No existe ventana rival."
    );
  }

  const matchIds =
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
      .select("*")
      .in(
        "id",
        matchIds
      );

  if (matchesError) {
    throw new Error(
      matchesError.message
    );
  }

  const matchById =
    new Map(
      (matches ?? []).map(
        match => [
          Number(match.id),
          match,
        ]
      )
    );

  const orderedMatches =
    membership
      .map(
        row =>
          matchById.get(
            Number(
              row.partido_id
            )
          )
      )
      .filter(Boolean);

  // =======================================================
  // DETECTAR EQUIPO RIVAL
  // =======================================================

  const counts =
    new Map();

  for (
    const match
    of orderedMatches
  ) {
    for (
      const teamId
      of [
        Number(
          match.equipo_local_id
        ),
        Number(
          match.equipo_visitante_id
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
          ) ?? 0
        ) + 1
      );
    }
  }

  const rivalEntry =
    [
      ...counts.entries(),
    ].sort(
      (a, b) =>
        b[1] - a[1]
    )[0];

  if (!rivalEntry) {
    throw new Error(
      "No pude detectar rival."
    );
  }

  const [
    rivalId,
    appearances,
  ] =
    rivalEntry;

  const rival =
    teamById.get(
      rivalId
    );

  console.log("");

  console.log(
    `Barcelona ID: ${barcaId}`
  );

  console.log(
    `Rival ID: ${rivalId}`
  );

  console.log(
    `Rival: ${
      rival?.nombre ??
      rival?.name ??
      "N/D"
    }`
  );

  console.log(
    `Presente en ventana rival: ${appearances}/${orderedMatches.length}`
  );

  // =======================================================
  // PLAYER STATS
  // =======================================================

  const {
    data: playerSources,
    error: sourcesError,
  } =
    await supabase
      .from(
        "jugador_fuentes"
      )
      .select(
        "jugador_id"
      )
      .eq(
        "fuente",
        SOURCE
      );

  if (sourcesError) {
    throw new Error(
      sourcesError.message
    );
  }

  const apiPlayerIds =
    new Set(
      (playerSources ?? []).map(
        row =>
          Number(
            row.jugador_id
          )
      )
    );

  const {
    data: matchPlayers,
    error: matchPlayersError,
  } =
    await supabase
      .from(
        "partido_jugadores"
      )
      .select("*")
      .in(
        "partido_id",
        matchIds
      )
      .eq(
        "equipo_id",
        rivalId
      );

  if (matchPlayersError) {
    throw new Error(
      matchPlayersError.message
    );
  }

  const rivalPlayers =
    (matchPlayers ?? [])
      .filter(
        row =>
          apiPlayerIds.has(
            Number(
              row.jugador_id
            )
          )
      );

  const playerIdsByMatch =
    new Map();

  for (
    const row
    of rivalPlayers
  ) {
    const matchId =
      Number(
        row.partido_id
      );

    if (
      !playerIdsByMatch.has(
        matchId
      )
    ) {
      playerIdsByMatch.set(
        matchId,
        []
      );
    }

    playerIdsByMatch.get(
      matchId
    ).push(
      row
    );
  }

  // =======================================================
  // COBERTURA GRID
  // =======================================================

  const summary =
    orderedMatches.map(
      (
        match,
        index
      ) => {
        const rows =
          playerIdsByMatch.get(
            Number(
              match.id
            )
          ) ?? [];

        const withGrid =
          rows.filter(
            row =>
              row.formation_field !==
                null &&
              row.formation_field !==
                undefined &&
              row.formation_position !==
                null &&
              row.formation_position !==
                undefined
          ).length;

        return {
          posicion:
            index + 1,

          partido:
            match.id,

          fecha:
            match.fecha,

          encuentro:
            `${
              teamById.get(
                Number(
                  match.equipo_local_id
                )
              )?.nombre ??
              match.equipo_local_id
            } vs ${
              teamById.get(
                Number(
                  match.equipo_visitante_id
                )
              )?.nombre ??
              match.equipo_visitante_id
            }`,

          jugadoresApi:
            rows.length,

          grid:
            withGrid,
        };
      }
    );

  console.log("");

  console.log(
    "========================================"
  );

  console.log(
    "VENTANA RIVAL"
  );

  console.log(
    "========================================"
  );

  console.table(
    summary
  );

  const matchesWithPlayers =
    summary.filter(
      row =>
        row.jugadoresApi >
        0
    ).length;

  const matchesWithGrid =
    summary.filter(
      row =>
        row.grid >=
        11
    ).length;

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
    `Partidos ventana: ${summary.length}`
  );

  console.log(
    `Partidos con jugadores API-Football: ${matchesWithPlayers}`
  );

  console.log(
    `Partidos con 11+ grids: ${matchesWithGrid}`
  );

  console.log(
    `partido_jugadores rival: ${rivalPlayers.length}`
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