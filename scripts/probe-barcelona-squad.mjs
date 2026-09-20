const token =
  process.env.SPORTMONKS_API_TOKEN;

if (!token) {
  console.error(
    "❌ Falta SPORTMONKS_API_TOKEN"
  );

  process.exit(1);
}

const TEAM_ID = 83;

async function request(
  label,
  url
) {
  console.log(
    `\n================================`
  );

  console.log(label);

  console.log(
    `================================`
  );

  const response =
    await fetch(url);

  console.log(
    "HTTP:",
    response.status,
    response.statusText
  );

  const body =
    await response.json();

  if (!response.ok) {
    console.dir(
      body,
      {
        depth: 5,
      }
    );

    return null;
  }

  return body;
}

// ========================================
// 1. EQUIPO
// ========================================

const team =
  await request(
    "1. FC Barcelona - Team endpoint",

    `https://api.sportmonks.com/v3/football/teams/${TEAM_ID}?api_token=${token}`
  );

if (team?.data) {
  console.log(
    "\n✅ EQUIPO ENCONTRADO"
  );

  console.log({
    id:
      team.data.id,

    name:
      team.data.name,

    short_code:
      team.data.short_code,

    country_id:
      team.data.country_id,
  });
}

// ========================================
// 2. PLANTILLA ACTUAL
// ========================================

const squad =
  await request(
    "2. FC Barcelona - Squad endpoint",

    `https://api.sportmonks.com/v3/football/squads/teams/${TEAM_ID}?api_token=${token}&include=player;position;detailedPosition`
  );

if (
  Array.isArray(
    squad?.data
  )
) {
  console.log(
    `\n✅ JUGADORES ENCONTRADOS: ${squad.data.length}`
  );

  for (
    const item of
    squad.data
  ) {
    console.log({
      player_id:
        item.player_id,

      name:
        item.player
          ?.display_name ??
        item.player
          ?.name ??
        "N/D",

      position:
        item.position
          ?.name ??
        "N/D",

      detailed_position:
        item.detailedposition
          ?.name ??
        item.detailedPosition
          ?.name ??
        "N/D",

      captain:
        item.is_captain ??
        false,
    });
  }
}