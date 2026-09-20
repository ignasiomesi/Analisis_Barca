import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const API_BASE_URL = "https://v3.football.api-sports.io";

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/u)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u);
    if (match) {
      process.env[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/u, "$2");
    }
  }
}

function assertConfiguration() {
  for (const name of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "API_FOOTBALL_KEY"]) {
    if (!process.env[name]) {
      throw new Error(`${name} no está configurada.`);
    }
  }
}

async function findTarget(client) {
  const { data: season, error: seasonError } = await client
    .from("temporadas")
    .select("id")
    .eq("nombre", "2022/23")
    .limit(1)
    .maybeSingle();
  const { data: competition, error: competitionError } = await client
    .from("competiciones")
    .select("id")
    .eq("nombre", "LaLiga")
    .limit(1)
    .maybeSingle();
  if (seasonError || competitionError || !season || !competition) {
    throw new Error("No se pudo resolver la temporada o competición objetivo.");
  }

  const { data: matches, error: matchesError } = await client
    .from("partidos")
    .select("id, fecha, equipo_local_id, equipo_visitante_id, goles_local, goles_visitante")
    .eq("temporada_id", season.id)
    .eq("competicion_id", competition.id)
    .gte("fecha", "2022-08-20T00:00:00Z")
    .lt("fecha", "2022-08-22T00:00:00Z");
  if (matchesError || !matches) {
    throw new Error("No se pudo consultar el partido objetivo.");
  }

  const teamIds = [...new Set(matches.flatMap((match) => [match.equipo_local_id, match.equipo_visitante_id]))];
  const { data: teams, error: teamsError } = await client
    .from("equipos")
    .select("id, nombre")
    .in("id", teamIds);
  if (teamsError || !teams) {
    throw new Error("No se pudieron resolver los equipos del partido objetivo.");
  }

  const teamMap = new Map(teams.map((team) => [team.id, team.nombre]));
  const targetMatches = matches.filter((match) =>
    teamMap.get(match.equipo_local_id) === "Real Sociedad"
    && teamMap.get(match.equipo_visitante_id) === "Barcelona"
    && match.goles_local === 1
    && match.goles_visitante === 4,
  );
  if (targetMatches.length !== 1) {
    throw new Error(`Se esperaban 1 partido objetivo y se encontraron ${targetMatches.length}.`);
  }

  const match = targetMatches[0];
  const { data: source, error: sourceError } = await client
    .from("fuentes_datos")
    .select("id, nombre")
    .eq("nombre", "API-Football")
    .limit(1)
    .maybeSingle();
  if (sourceError || !source) {
    throw new Error("No se encontró la fuente API-Football.");
  }

  const { data: matchSource, error: matchSourceError } = await client
    .from("partido_fuentes")
    .select("external_id")
    .eq("partido_id", match.id)
    .eq("fuente_id", source.id)
    .limit(1)
    .maybeSingle();
  if (matchSourceError || !matchSource?.external_id) {
    throw new Error("No se encontró external_id para el partido objetivo.");
  }

  return {
    match,
    source,
    externalId: matchSource.external_id,
    homeTeamId: match.equipo_local_id,
    awayTeamId: match.equipo_visitante_id,
    homeTeamName: teamMap.get(match.equipo_local_id),
    awayTeamName: teamMap.get(match.equipo_visitante_id),
  };
}

async function fetchApiFootball(pathname, externalId) {
  const query = new URLSearchParams({ fixture: externalId });
  const response = await fetch(`${API_BASE_URL}${pathname}?${query}`, {
    headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY },
    signal: AbortSignal.timeout(30000),
  });
  const body = await response.json();
  if (!response.ok || !Array.isArray(body.response) || Object.keys(body.errors ?? {}).length > 0) {
    throw new Error(`API-Football respondió ${response.status} en ${pathname}.`);
  }
  return body.response;
}

function normalizeEvent(event, target) {
  const detail = event.detail ?? null;
  const eventTeamName = event.team?.name;
  const databaseTeamId = eventTeamName === target.homeTeamName
    ? target.homeTeamId
    : eventTeamName === target.awayTeamName
      ? target.awayTeamId
      : null;
  let type = "otro";
  if (event.type === "Goal") {
    type = "gol";
  } else if (event.type === "Card" && detail?.toLowerCase().includes("red")) {
    type = "roja";
  } else if (event.type === "Card") {
    type = "amarilla";
  }

  return {
    partido_id: target.match.id,
    fuente_id: target.source.id,
    tipo: type,
    minuto: event.time?.elapsed ?? null,
    minuto_extra: event.time?.extra ?? null,
    equipo_id: databaseTeamId,
    jugador: event.player?.name ?? null,
    asistente: event.assist?.name ?? null,
    detalle: detail,
  };
}

function statisticValue(statistics, type) {
  const item = statistics.find((statistic) => statistic.type === type);
  if (item?.value === null || item?.value === undefined) {
    return null;
  }
  if (typeof item.value === "number") {
    return item.value;
  }
  const number = Number.parseFloat(String(item.value).replace("%", ""));
  return Number.isNaN(number) ? null : number;
}

function mapStatistics(response, target) {
  const byTeamName = new Map(response.map((entry) => [entry.team?.name, entry.statistics ?? []]));
  const home = byTeamName.get(target.homeTeamName) ?? [];
  const away = byTeamName.get(target.awayTeamName) ?? [];
  const pair = (type) => ({
    local: statisticValue(home, type),
    visitante: statisticValue(away, type),
  });
  const corners = pair("Corner Kicks");
  const possession = pair("Ball Possession");
  const shots = pair("Total Shots");
  const shotsOnTarget = pair("Shots on Goal");
  const fouls = pair("Fouls");
  const offsides = pair("Offsides");
  const yellowCards = pair("Yellow Cards");
  const redCards = pair("Red Cards");

  return {
    partido_id: target.match.id,
    corners_local: corners.local,
    corners_visitante: corners.visitante,
    posesion_local: possession.local,
    posesion_visitante: possession.visitante,
    tiros_local: shots.local,
    tiros_visitante: shots.visitante,
    tiros_arco_local: shotsOnTarget.local,
    tiros_arco_visitante: shotsOnTarget.visitante,
    faltas_local: fouls.local,
    faltas_visitante: fouls.visitante,
    offsides_local: offsides.local,
    offsides_visitante: offsides.visitante,
    amarillas_local: yellowCards.local,
    amarillas_visitante: yellowCards.visitante,
    rojas_local: redCards.local,
    rojas_visitante: redCards.visitante,
  };
}

async function replaceEvents(client, target, events) {
  const { error: deleteError } = await client
    .from("eventos_partido")
    .delete()
    .eq("partido_id", target.match.id)
    .eq("fuente_id", target.source.id);
  if (deleteError) {
    throw new Error(`No se pudieron reemplazar eventos: ${deleteError.message}`);
  }

  if (events.length === 0) {
    return;
  }
  const { error: insertError } = await client.from("eventos_partido").insert(events);
  if (insertError) {
    throw new Error(`No se pudieron guardar eventos: ${insertError.message}`);
  }
}

async function replaceStatistics(client, target, statistics) {
  const { error: deleteError } = await client.from("estadisticas_partido").delete().eq("partido_id", target.match.id);
  if (deleteError) {
    throw new Error(`No se pudieron reemplazar estadísticas: ${deleteError.message}`);
  }

  const { error: insertError } = await client.from("estadisticas_partido").insert(statistics);
  if (insertError) {
    throw new Error(`No se pudieron guardar estadísticas: ${insertError.message}`);
  }
}

async function readStoredCounts(client, target) {
  const { data: events, error: eventsError } = await client
    .from("eventos_partido")
    .select("tipo, minuto, minuto_extra, equipo_id, jugador")
    .eq("partido_id", target.match.id)
    .eq("fuente_id", target.source.id);
  const { data: statistics, error: statisticsError } = await client
    .from("estadisticas_partido")
    .select("corners_local, corners_visitante, posesion_local, posesion_visitante, tiros_local, tiros_visitante, tiros_arco_local, tiros_arco_visitante, faltas_local, faltas_visitante, offsides_local, offsides_visitante, amarillas_local, amarillas_visitante, rojas_local, rojas_visitante")
    .eq("partido_id", target.match.id);
  if (eventsError || statisticsError) {
    throw new Error("No se pudo verificar el enriquecimiento guardado.");
  }

  const eventKeys = new Set((events ?? []).map((event) => [
    event.tipo,
    event.minuto,
    event.minuto_extra,
    event.equipo_id,
    event.jugador,
  ].join("|")));
  return {
    storedEvents: events?.length ?? 0,
    uniqueEventKeys: eventKeys.size,
    statisticsRows: statistics?.length ?? 0,
    eventsByTeam: {
      home: events?.filter((event) => event.equipo_id === target.homeTeamId).length ?? 0,
      away: events?.filter((event) => event.equipo_id === target.awayTeamId).length ?? 0,
    },
    statistics: statistics?.[0] ?? null,
  };
}

async function main() {
  loadLocalEnv();
  assertConfiguration();
  const client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
  const target = await findTarget(client);
  const [apiEvents, apiStatistics] = await Promise.all([
    fetchApiFootball("/fixtures/events", target.externalId),
    fetchApiFootball("/fixtures/statistics", target.externalId),
  ]);
  const events = apiEvents
    .filter((event) => event.type === "Goal" || event.type === "Card")
    .map((event) => normalizeEvent(event, target));
  const statistics = mapStatistics(apiStatistics, target);

  await replaceEvents(client, target, events);
  await replaceStatistics(client, target, statistics);
  const stored = await readStoredCounts(client, target);
  console.log(JSON.stringify({
    matchId: target.match.id,
    externalId: target.externalId,
    apiEvents: apiEvents.length,
    savedEvents: events.length,
    ...stored,
    homeTeamId: target.homeTeamId,
    awayTeamId: target.awayTeamId,
  }));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});