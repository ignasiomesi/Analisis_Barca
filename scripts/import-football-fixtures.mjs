import fs from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

const API_BASE_URL = "https://v3.football.api-sports.io";
const DEFAULT_TEAM = 529;
const DEFAULT_LEAGUE = 140;
const DEFAULT_SEASON = 2022;
const DEFAULT_EXPECTED_COUNT = 38;

function formatSeasonName(season) {
  return `${season}/${String(season + 1).slice(-2)}`;
}

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");

  if (!fs.existsSync(envPath)) {
    return;
  }

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/u)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u);
    if (!match) {
      continue;
    }

    const [, name, rawValue] = match;
    const value = rawValue.trim().replace(/^(["'])(.*)\1$/u, "$2");
    process.env[name] = value;
  }
}

function parseArgs() {
  const values = {
    team: DEFAULT_TEAM,
    league: DEFAULT_LEAGUE,
    season: DEFAULT_SEASON,
    expectedCount: DEFAULT_EXPECTED_COUNT,
  };

  for (let index = 2; index < process.argv.length; index += 1) {
    const argument = process.argv[index];
    const nextValue = process.argv[index + 1];

    if (!argument.startsWith("--") || nextValue === undefined) {
      continue;
    }

    const key = argument.slice(2);
    if (key in values) {
      values[key] = Number(nextValue);
      index += 1;
    }
  }

  return values;
}

function assertConfiguration() {
  for (const name of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "API_FOOTBALL_KEY"]) {
    if (!process.env[name]) {
      throw new Error(`${name} no está configurada.`);
    }
  }
}

async function getFixtures({ team, league, season }) {
  const query = new URLSearchParams({ team: String(team), league: String(league), season: String(season) });
  const response = await fetch(`${API_BASE_URL}/fixtures?${query}`, {
    headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY },
    signal: AbortSignal.timeout(30000),
  });
  const body = await response.json();

  if (!response.ok || !Array.isArray(body.response)) {
    throw new Error(`API-Football respondió ${response.status}.`);
  }

  if (Object.keys(body.errors ?? {}).length > 0) {
    throw new Error("API-Football devolvió errores.");
  }

  return body.response;
}

async function findFirst(client, table, filters) {
  let query = client.from(table).select("*").limit(1);
  for (const [column, value] of Object.entries(filters)) {
    query = query.eq(column, value);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Consulta de ${table} falló: ${error.message}`);
  }

  return data?.[0] ?? null;
}

async function insertRow(client, table, row) {
  const { data, error } = await client.from(table).insert(row).select("*").single();
  if (error) {
    throw new Error(`Inserción en ${table} falló: ${error.message}`);
  }

  return data;
}

async function updateRow(client, table, id, row) {
  const { data, error } = await client.from(table).update(row).eq("id", id).select("*").single();
  if (error) {
    throw new Error(`Actualización en ${table} falló: ${error.message}`);
  }

  return data;
}

async function ensureReference(client, table, filters, values) {
  const existing = await findFirst(client, table, filters);
  return existing ? updateRow(client, table, existing.id, values) : insertRow(client, table, values);
}

async function ensureTeam(client, team) {
  const values = {
    nombre: team.name,
    ...(team.country ? { pais: team.country } : {}),
    ...(team.logo ? { escudo_url: team.logo } : {}),
  };
  const existing = await findFirst(client, "equipos", { nombre: team.name });
  return existing ? updateRow(client, "equipos", existing.id, values) : insertRow(client, "equipos", values);
}

function getFixtureDate(fixture) {
  return fixture.fixture?.date ?? null;
}

function getMatchValues(fixture, seasonId, competitionId, homeId, awayId) {
  return {
    temporada_id: seasonId,
    competicion_id: competitionId,
    equipo_local_id: homeId,
    equipo_visitante_id: awayId,
    fecha: getFixtureDate(fixture),
    jornada: fixture.league?.round ?? null,
    fase: fixture.league?.stage ?? null,
    goles_local: fixture.goals?.home ?? null,
    goles_visitante: fixture.goals?.away ?? null,
    estado: fixture.fixture?.status?.short ?? fixture.fixture?.status?.long ?? null,
    estadio: fixture.fixture?.venue?.name ?? null,
    arbitro: fixture.fixture?.referee ?? null,
  };
}

async function ensureMatch(client, fixture, seasonId, competitionId, sourceId, teamIds) {
  const externalId = String(fixture.fixture.id);
  const sourceMatch = await findFirst(client, "partido_fuentes", {
    fuente_id: sourceId,
    external_id: externalId,
  });
  const values = getMatchValues(
    fixture,
    seasonId,
    competitionId,
    teamIds.get(fixture.teams.home.id),
    teamIds.get(fixture.teams.away.id),
  );
  const match = sourceMatch
    ? await updateRow(client, "partidos", sourceMatch.partido_id, values)
    : await insertRow(client, "partidos", values);

  const sourceValues = {
    partido_id: match.id,
    fuente_id: sourceId,
    external_id: externalId,
    last_synced_at: new Date().toISOString(),
  };
  if (sourceMatch) {
    await updateRow(client, "partido_fuentes", sourceMatch.id, sourceValues);
  } else {
    await insertRow(client, "partido_fuentes", sourceValues);
  }
}

async function countImported(client, sourceId, seasonId, competitionId, externalIds, barcelonaId) {
  const { data, error } = await client
    .from("partido_fuentes")
    .select("external_id, partido_id")
    .eq("fuente_id", sourceId)
    ;
  if (error) {
    throw new Error(`Verificación de partidos falló: ${error.message}`);
  }

  const matchIds = [...new Set(data.map((row) => row.partido_id))];
  const { data: matches, error: matchError } = await client
    .from("partidos")
    .select("id, equipo_local_id, equipo_visitante_id")
    .eq("temporada_id", seasonId)
    .eq("competicion_id", competitionId)
    .in("id", matchIds);
  if (matchError) {
    throw new Error(`Verificación de partidos falló: ${matchError.message}`);
  }

  const validMatchIds = new Set(matches.map((row) => row.id));
  const ids = data.filter((row) => validMatchIds.has(row.partido_id)).map((row) => row.external_id);
  const uniqueIds = new Set(ids);
  const expectedIds = new Set(externalIds);
  const importedMatches = matches.filter((row) => validMatchIds.has(row.id));
  return {
    matches: importedMatches.length,
    uniqueFixtureIds: uniqueIds.size,
    expectedFixtureIdsPresent: externalIds.every((id) => uniqueIds.has(id)),
    unexpectedFixtureIds: ids.filter((id) => !expectedIds.has(id)).length,
    barcelonaAppearances: importedMatches.filter(
      (row) => row.equipo_local_id === barcelonaId || row.equipo_visitante_id === barcelonaId,
    ).length,
  };
}

async function main() {
  loadLocalEnv();
  assertConfiguration();
  const args = parseArgs();
  const client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(30000) }),
    },
  });
  const fixtures = await getFixtures(args);

  if (fixtures.length !== args.expectedCount) {
    throw new Error(`Se esperaban ${args.expectedCount} fixtures y API-Football devolvió ${fixtures.length}.`);
  }

  const season = await ensureReference(client, "temporadas", {
    nombre: formatSeasonName(args.season),
  }, {
    nombre: formatSeasonName(args.season),
    anio_inicio: args.season,
    anio_fin: args.season + 1,
  });
  const competition = await ensureReference(client, "competiciones", { nombre: "LaLiga" }, {
    nombre: "LaLiga",
    pais: "Spain",
    tipo: "league",
  });
  const source = await ensureReference(client, "fuentes_datos", { nombre: "API-Football" }, {
    nombre: "API-Football",
    base_url: API_BASE_URL,
  });

  const teams = new Map();
  for (const fixture of fixtures) {
    for (const team of [fixture.teams.home, fixture.teams.away]) {
      if (!teams.has(team.id)) {
        const savedTeam = await ensureTeam(client, team);
        teams.set(team.id, savedTeam.id);
      }
    }
  }

  for (const fixture of fixtures) {
    await ensureMatch(client, fixture, season.id, competition.id, source.id, teams);
  }

  const verification = await countImported(
    client,
    source.id,
    season.id,
    competition.id,
    fixtures.map((fixture) => String(fixture.fixture.id)),
    teams.get(args.team),
  );
  if (
    verification.matches !== fixtures.length
    || verification.uniqueFixtureIds !== fixtures.length
    || !verification.expectedFixtureIdsPresent
    || verification.barcelonaAppearances !== fixtures.length
  ) {
    throw new Error("La verificación final no coincide con los fixtures importados.");
  }
  console.log(JSON.stringify({
    team: args.team,
    league: args.league,
    season: args.season,
    fixturesFromApi: fixtures.length,
    teamsProcessed: teams.size,
    ...verification,
  }));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});