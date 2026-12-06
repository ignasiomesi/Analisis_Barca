const apiKey =
  process.env.GOAL_API_KEY ??
  process.env.GOAL_API_TOKEN ??
  process.env.GOAL_KEY;

if (!apiKey) {
  console.error("❌ No encontré la API key de GOAL.");
  process.exit(1);
}

const BASE_URL =
  "https://api.goal-api.com/v1";

const BARCA_TEAM_ID =
  "cmr7m55u15efyrx06ndeg0510";

// GOAL playerId obtenido de la alineación que acabamos de consultar.
const LAMINE_YAMAL_ID =
  "cmr7m5auk5g6xrx060hkzu2u6";

async function goalGet(path) {
  const response =
    await fetch(
      `${BASE_URL}${path}`,
      {
        headers: {
          Authorization:
            `Bearer ${apiKey}`,
        },
      }
    );

  const body =
    await response.json();

  if (!response.ok) {
    console.log(
      `❌ HTTP ${response.status} · ${path}`
    );

    console.dir(
      body,
      {
        depth: 4,
      }
    );

    return null;
  }

  return body;
}

console.log(
  "\n========================================"
);

console.log(
  "GOAL · BARCELONA PLAYER COVERAGE"
);

console.log(
  "========================================"
);

// =========================================================
// 1. ÚLTIMOS RESULTADOS
// =========================================================

const resultsPayload =
  await goalGet(
    `/teams/${BARCA_TEAM_ID}/results?limit=5`
  );

const fixtures =
  Array.isArray(
    resultsPayload?.data
  )
    ? resultsPayload.data
    : [];

console.log(
  `\nPartidos a comprobar: ${fixtures.length}`
);

// =========================================================
// 2. PLAYER LINES POR PARTIDO
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "PLAYER LINES POR PARTIDO"
);

console.log(
  "========================================"
);

let fixturesWithPlayers = 0;

for (
  const fixture of fixtures
) {
  const payload =
    await goalGet(
      `/fixtures/${fixture.id}/statistics`
    );

  if (!payload) {
    continue;
  }

  const stats =
    payload.data ?? {};

  const home =
    Array.isArray(
      stats?.players?.home
    )
      ? stats.players.home
      : [];

  const away =
    Array.isArray(
      stats?.players?.away
    )
      ? stats.players.away
      : [];

  const matchRows =
    Array.isArray(
      stats?.match?.fullTime
    )
      ? stats.match.fullTime
          .length
      : 0;

  const totalPlayers =
    home.length +
    away.length;

  if (
    totalPlayers > 0
  ) {
    fixturesWithPlayers++;
  }

  console.log(
    "\n----------------------------------------"
  );

  console.log(
    `${fixture.matchDate} · ${fixture.homeTeamName} ${fixture.homeTeamScore ?? "?"}-${fixture.awayTeamScore ?? "?"} ${fixture.awayTeamName}`
  );

  console.log({
    fixtureId:
      fixture.id,

    hasStatistics:
      stats.hasStatistics,

    matchRows,

    homePlayerLines:
      home.length,

    awayPlayerLines:
      away.length,

    totalPlayerLines:
      totalPlayers,
  });

  if (
    totalPlayers > 0
  ) {
    console.log(
      "\n🔥 PLAYER LINES ENCONTRADAS"
    );

    const sample =
      home.length > 0
        ? home[0]
        : away[0];

    console.log(
      "\nCampos disponibles:"
    );

    console.log(
      Object.keys(
        sample
      )
    );

    console.log(
      "\nEjemplo:"
    );

    console.dir(
      sample,
      {
        depth: 5,
      }
    );
  }
}

console.log(
  "\n========================================"
);

console.log(
  "RESUMEN FIXTURES"
);

console.log(
  "========================================"
);

console.log({
  checked:
    fixtures.length,

  withPlayerLines:
    fixturesWithPlayers,
});

// =========================================================
// 3. PLAYER STATISTICS DIRECTO
// =========================================================

console.log(
  "\n========================================"
);

console.log(
  "LAMINE YAMAL · PLAYER STATISTICS"
);

console.log(
  "========================================"
);

const playerPayload =
  await goalGet(
    `/players/${LAMINE_YAMAL_ID}/statistics`
  );

if (
  playerPayload?.data
) {
  const data =
    playerPayload.data;

  console.log(
    "\n✅ Endpoint del jugador respondió."
  );

  console.log(
    "\nClaves principales:"
  );

  console.log(
    Object.keys(
      data
    )
  );

  console.log(
    "\nBASIC:"
  );

  console.dir(
    data.basic,
    {
      depth: 4,
    }
  );

  console.log(
    "\nPERFORMANCE:"
  );

  console.dir(
    data.performance,
    {
      depth: 4,
    }
  );

  console.log(
    "\nATTACKING:"
  );

  console.dir(
    data.attacking,
    {
      depth: 4,
    }
  );

  console.log(
    "\nPASSING:"
  );

  console.dir(
    data.passing,
    {
      depth: 4,
    }
  );

  console.log(
    "\nDUELS:"
  );

  console.dir(
    data.duels,
    {
      depth: 4,
    }
  );

  console.log(
    "\nDEFENDING:"
  );

  console.dir(
    data.defending,
    {
      depth: 4,
    }
  );

  console.log(
    "\nRECENT MATCHES:"
  );

  const recentMatches =
    Array.isArray(
      data.recentMatches
    )
      ? data.recentMatches
      : [];

  console.log(
    `Cantidad: ${recentMatches.length}`
  );

  if (
    recentMatches.length >
    0
  ) {
    console.log(
      "\nPrimeros registros:"
    );

    console.dir(
      recentMatches.slice(
        0,
        3
      ),
      {
        depth: 6,
      }
    );
  }
}

console.log(
  "\n========================================"
);

console.log(
  "FIN"
);

console.log(
  "========================================\n"
);