const apiKey =
  process.env.GOAL_API_KEY ??
  process.env.GOAL_API_TOKEN ??
  process.env.GOAL_KEY;

if (!apiKey) {
  const availableNames =
    Object.keys(process.env)
      .filter((key) =>
        key.startsWith("GOAL_")
      );

  console.error(
    "❌ No encontré la API key de GOAL."
  );

  console.log(
    "Variables GOAL_ detectadas:",
    availableNames.length
      ? availableNames.join(", ")
      : "ninguna"
  );

  process.exit(1);
}

const BASE_URL =
  "https://api.goal-api.com/v1";

const BARCA_TEAM_ID =
  "cmr7m55u15efyrx06ndeg0510";

// ========================================
// REQUEST
// ========================================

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

  console.log(
    `HTTP ${response.status} · ${path}`
  );

  if (!response.ok) {
    console.dir(
      body,
      {
        depth: 5,
      }
    );

    throw new Error(
      `GOAL respondió ${response.status}`
    );
  }

  return body;
}

// ========================================
// HEADER
// ========================================

console.log(
  "\n========================================"
);

console.log(
  "GOAL · BARCELONA PLAYER MATCH STATS"
);

console.log(
  "========================================"
);

// ========================================
// 1. PARTIDOS RECIENTES
// ========================================

console.log(
  "\n1. Buscando partidos recientes del Barça..."
);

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
  `\nPartidos encontrados: ${fixtures.length}`
);

for (
  const fixture of fixtures
) {
  console.log({
    id:
      fixture.id,

    date:
      fixture.matchDate,

    status:
      fixture.matchStatus,

    home:
      fixture.homeTeamName,

    away:
      fixture.awayTeamName,

    score:
      `${fixture.homeTeamScore ?? "?"}-${fixture.awayTeamScore ?? "?"}`,
  });
}

const fixture =
  fixtures.find(
    (item) =>
      item.matchStatus ===
      "FINISHED"
  ) ??
  fixtures[0];

if (!fixture) {
  console.error(
    "\n❌ GOAL no devolvió un partido reciente."
  );

  process.exit(1);
}

console.log(
  "\n✅ Partido elegido:"
);

console.log({
  id:
    fixture.id,

  date:
    fixture.matchDate,

  home:
    fixture.homeTeamName,

  away:
    fixture.awayTeamName,
});

// ========================================
// 2. ALINEACIONES
// ========================================

console.log(
  "\n2. Consultando alineaciones..."
);

const lineupsPayload =
  await goalGet(
    `/fixtures/${fixture.id}/lineups`
  );

const lineups =
  lineupsPayload?.data ??
  {};

const homeStarters =
  lineups?.home
    ?.startingLineups ??
  [];

const homeSubs =
  lineups?.home
    ?.substitutes ??
  [];

const awayStarters =
  lineups?.away
    ?.startingLineups ??
  [];

const awaySubs =
  lineups?.away
    ?.substitutes ??
  [];

console.log({
  hasLineups:
    lineups.hasLineups,

  homeStarters:
    homeStarters.length,

  homeSubs:
    homeSubs.length,

  awayStarters:
    awayStarters.length,

  awaySubs:
    awaySubs.length,
});

// ========================================
// 3. ESTADÍSTICAS COMPLETAS
// ========================================

console.log(
  "\n3. Consultando estadísticas completas..."
);

const statsPayload =
  await goalGet(
    `/fixtures/${fixture.id}/statistics`
  );

const stats =
  statsPayload?.data ??
  {};

console.log(
  "\nClaves recibidas dentro de data:"
);

console.log(
  Object.keys(stats)
);

console.log(
  "\nhasStatistics:",
  stats.hasStatistics
);

// ========================================
// 4. PLAYER LINES
// ========================================

const homePlayerStats =
  Array.isArray(
    stats?.players?.home
  )
    ? stats.players.home
    : [];

const awayPlayerStats =
  Array.isArray(
    stats?.players?.away
  )
    ? stats.players.away
    : [];

console.log(
  "\n========================================"
);

console.log(
  "PLAYER LINES"
);

console.log(
  "========================================"
);

console.log({
  home:
    homePlayerStats.length,

  away:
    awayPlayerStats.length,
});

// ========================================
// 5. DETERMINAR LADO DEL BARCELONA
// ========================================

const barcaIsHome =
  fixture.homeTeamId ===
  BARCA_TEAM_ID;

const barcaPlayerStats =
  barcaIsHome
    ? homePlayerStats
    : awayPlayerStats;

const rivalPlayerStats =
  barcaIsHome
    ? awayPlayerStats
    : homePlayerStats;

console.log(
  "\nBarcelona lado:",
  barcaIsHome
    ? "home"
    : "away"
);

console.log(
  "Stats jugadores Barça:",
  barcaPlayerStats.length
);

console.log(
  "Stats jugadores rival:",
  rivalPlayerStats.length
);

// ========================================
// 6. MOSTRAR ESTRUCTURA
// ========================================

if (
  barcaPlayerStats.length >
  0
) {
  console.log(
    "\n🔥 ¡GOAL TIENE PLAYER STATS DEL BARÇA!"
  );

  console.log(
    "\nCampos disponibles:"
  );

  console.log(
    Object.keys(
      barcaPlayerStats[0]
    )
  );

  console.log(
    "\nPrimeros 3 jugadores:"
  );

  console.dir(
    barcaPlayerStats.slice(
      0,
      3
    ),
    {
      depth: 6,
    }
  );
} else {
  console.log(
    "\n⚠️ Este partido no devolvió player lines."
  );

  console.log(
    "Puede significar que este fixture no las tiene o que necesitamos probar otro partido."
  );
}

// ========================================
// 7. ALINEACIÓN BARCELONA
// ========================================

const barcaStarters =
  barcaIsHome
    ? homeStarters
    : awayStarters;

console.log(
  "\n========================================"
);

console.log(
  "ALINEACIÓN BARCELONA"
);

console.log(
  "========================================"
);

for (
  const player of
  barcaStarters
) {
  console.log({
    playerId:
      player.playerId,

    name:
      player.lineupPlayer,

    number:
      player.lineupNumber,

    position:
      player.playerPosition,

    lineupPosition:
      player.lineupPosition,
  });
}

console.log(
  "\n========================================"
);

console.log(
  "FIN DEL PROBE"
);

console.log(
  "========================================\n"
);