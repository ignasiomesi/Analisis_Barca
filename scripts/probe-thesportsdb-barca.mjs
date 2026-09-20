const BASE_URL =
  "https://www.thesportsdb.com/api/v1/json/123";

const BARCA_ID = "133739";

async function request(
  label,
  endpoint
) {
  console.log(
    "\n========================================"
  );

  console.log(label);

  console.log(
    "========================================"
  );

  const response =
    await fetch(
      `${BASE_URL}/${endpoint}`
    );

  console.log(
    "HTTP:",
    response.status,
    response.statusText
  );

  if (!response.ok) {
    console.log(
      "❌ Error HTTP"
    );

    return null;
  }

  const body =
    await response.json();

  return body;
}

// =========================================================
// 1. PLANTILLA
// =========================================================

const squad =
  await request(
    "1. PLANTILLA BARCELONA",
    `lookup_all_players.php?id=${BARCA_ID}`
  );

const players =
  Array.isArray(
    squad?.player
  )
    ? squad.player
    : [];

console.log(
  `Jugadores encontrados: ${players.length}`
);

for (
  const player of
  players.slice(
    0,
    10
  )
) {
  console.log({
    id:
      player.idPlayer,

    name:
      player.strPlayer,

    position:
      player.strPosition,

    nationality:
      player.strNationality,
  });
}

// =========================================================
// 2. ÚLTIMO PARTIDO
// =========================================================

const lastEvents =
  await request(
    "2. ÚLTIMOS PARTIDOS",
    `eventslast.php?id=${BARCA_ID}`
  );

const events =
  Array.isArray(
    lastEvents?.results
  )
    ? lastEvents.results
    : [];

console.log(
  `Partidos encontrados: ${events.length}`
);

for (
  const event of
  events
) {
  console.log({
    id:
      event.idEvent,

    date:
      event.dateEvent,

    home:
      event.strHomeTeam,

    away:
      event.strAwayTeam,

    score:
      `${event.intHomeScore ?? "?"}-${event.intAwayScore ?? "?"}`,
  });
}

const event =
  events[0];

if (!event) {
  console.log(
    "\n❌ No tenemos partido para probar."
  );

  process.exit(0);
}

// =========================================================
// 3. ALINEACIÓN
// =========================================================

const lineup =
  await request(
    "3. ALINEACIÓN DEL PARTIDO",
    `lookuplineup.php?id=${event.idEvent}`
  );

console.log(
  "\nClaves lineup:"
);

console.log(
  Object.keys(
    lineup ?? {}
  )
);

console.dir(
  lineup,
  {
    depth: 3,
  }
);

// =========================================================
// 4. ESTADÍSTICAS DEL EVENTO
// =========================================================

const eventStats =
  await request(
    "4. ESTADÍSTICAS DEL PARTIDO",
    `lookupeventstats.php?id=${event.idEvent}`
  );

console.log(
  "\nClaves event stats:"
);

console.log(
  Object.keys(
    eventStats ?? {}
  )
);

console.dir(
  eventStats,
  {
    depth: 4,
  }
);

// =========================================================
// 5. PRIMER JUGADOR
// =========================================================

const testPlayer =
  players.find(
    player =>
      player.strPlayer
        ?.toLowerCase()
        .includes("yamal")
  ) ??
  players[0];

if (testPlayer) {
  console.log(
    "\nJugador elegido:"
  );

  console.log({
    id:
      testPlayer.idPlayer,

    name:
      testPlayer.strPlayer,
  });

  const playerStats =
    await request(
      "5. ESTADÍSTICAS DEL JUGADOR",
      `lookupplayerstats.php?id=${testPlayer.idPlayer}`
    );

  console.log(
    "\nClaves player stats:"
  );

  console.log(
    Object.keys(
      playerStats ?? {}
    )
  );

  console.dir(
    playerStats,
    {
      depth: 5,
    }
  );

  const playerResults =
    await request(
      "6. RESULTADOS DEL JUGADOR",
      `playerresults.php?id=${testPlayer.idPlayer}`
    );

  console.log(
    "\nClaves player results:"
  );

  console.log(
    Object.keys(
      playerResults ?? {}
    )
  );

  console.dir(
    playerResults,
    {
      depth: 4,
    }
  );
}

console.log(
  "\n========================================"
);

console.log(
  "FIN DEL PROBE"
);

console.log(
  "========================================"
);