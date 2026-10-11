import type { Match, SeasonGroup } from "@/types/football";
import { MOCK_SEASONS } from "@/lib/mock-data";
import { supabase } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

const API_BASE_URL = process.env.FOOTBALL_API_BASE_URL ?? "https://www.thesportsdb.com/api/v1/json/3";

async function fetchFromFootballApi(): Promise<SeasonGroup[]> {
  if (!process.env.FOOTBALL_API_BASE_URL && !process.env.FOOTBALL_API_KEY) {
    return [];
  }

  try {
    const response = await fetch(`${API_BASE_URL}/eventsteam.php?id=133676`, {
      headers: {
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return Array.isArray(data?.events) ? transformApiResponse(data.events) : [];
  } catch {
    return [];
  }
}

function transformApiResponse(events: unknown[]): SeasonGroup[] {
  return [
    {
      season: "2024/25",
      competitions: [
        {
          id: "api-competition",
          name: "Datos de la API",
          matches: (events as Match[]).map((event) => ({
            ...event,
            source: "api",
          })),
        },
      ],
    },
  ];
}

type SupabaseSeason = { id: number; nombre: string };
type SupabaseCompetition = { id: number; nombre: string };
type SupabaseTeam = { id: number; nombre: string; pais: string | null; escudo_url: string | null };
type SupabaseMatch = {
  id: number;
  temporada_id: number;
  competicion_id: number;
  equipo_local_id: number;
  equipo_visitante_id: number;
  fecha: string;
  jornada: string | null;
  fase: string | null;
  goles_local: number | null;
  goles_visitante: number | null;
  estado: string | null;
  estadio: string | null;
  arbitro: string | null;
};
type SupabaseEvent = {
  tipo: string;
  minuto: number | null;
  minuto_extra: number | null;
  equipo_id: number | null;
  jugador: string | null;
  asistente: string | null;
  detalle: string | null;
};
type SupabaseStatistics = {
  corners_local: number | null;
  corners_visitante: number | null;
  posesion_local: number | null;
  posesion_visitante: number | null;
  tiros_local: number | null;
  tiros_visitante: number | null;
  tiros_arco_local: number | null;
  tiros_arco_visitante: number | null;
  faltas_local: number | null;
  faltas_visitante: number | null;
  offsides_local: number | null;
  offsides_visitante: number | null;
  amarillas_local: number | null;
  amarillas_visitante: number | null;
  rojas_local: number | null;
  rojas_visitante: number | null;
};
type MatchEnrichment = {
  events: SupabaseEvent[];
  statistics: SupabaseStatistics | null;
};

function formatMatchDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No disponible";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatRound(value: string | null, phase: string | null): string {
  const round = value ?? phase;
  if (!round) {
    return "No disponible";
  }

  const regularSeasonRound = round.match(/regular season\s*-\s*(\d+)/iu);
  return regularSeasonRound ? `Jornada ${regularSeasonRound[1]}` : round;
}

function formatEventMinute(minute: number | null, extraMinute: number | null): string {
  if (minute === null) {
    return "No disponible";
  }

  return `${minute}${extraMinute === null ? "" : `+${extraMinute}`}\'`;
}

function statValue(value: number | null, isPossession = false): string | number {
  if (value === null) {
    return "No disponible";
  }

  return isPossession ? `${value}%` : value;
}

function mapEnrichment(
  enrichment: MatchEnrichment | undefined,
  row: SupabaseMatch,
): Pick<Match, "goals" | "yellowCards" | "redCards" | "corners" | "possession" | "shots" | "shotsOnTarget" | "fouls" | "offsides"> {
  const homeId = row.equipo_local_id;
  const goals = (enrichment?.events ?? [])
    .filter((event) => event.tipo === "gol")
    .map((event) => ({
      player: event.jugador ?? "No disponible",
      minute: formatEventMinute(event.minuto, event.minuto_extra),
      team: event.equipo_id === homeId ? "home" as const : "away" as const,
      assist: event.asistente ?? undefined,
      detail: event.detalle ?? undefined,
      ownGoal: event.detalle?.toLowerCase().includes("own goal") || undefined,
      penalty: event.detalle?.toLowerCase().includes("penalty") || undefined,
    }));
  const stats = enrichment?.statistics;

  return {
    goals,
    yellowCards: stats
      ? { home: statValue(stats.amarillas_local), away: statValue(stats.amarillas_visitante) }
      : undefined,
    redCards: stats
      ? { home: statValue(stats.rojas_local), away: statValue(stats.rojas_visitante) }
      : undefined,
    corners: stats
      ? { home: statValue(stats.corners_local), away: statValue(stats.corners_visitante) }
      : undefined,
    possession: stats
      ? { home: statValue(stats.posesion_local, true), away: statValue(stats.posesion_visitante, true) }
      : undefined,
    shots: stats
      ? { home: statValue(stats.tiros_local), away: statValue(stats.tiros_visitante) }
      : undefined,
    shotsOnTarget: stats
      ? { home: statValue(stats.tiros_arco_local), away: statValue(stats.tiros_arco_visitante) }
      : undefined,
    fouls: stats
      ? { home: statValue(stats.faltas_local), away: statValue(stats.faltas_visitante) }
      : undefined,
    offsides: stats
      ? { home: statValue(stats.offsides_local), away: statValue(stats.offsides_visitante) }
      : undefined,
  };
}

function mapSupabaseMatch(
  row: SupabaseMatch,
  season: SupabaseSeason,
  competition: SupabaseCompetition,
  teams: Map<number, SupabaseTeam>,
  enrichment?: MatchEnrichment,
): Match {
  const homeTeam = teams.get(row.equipo_local_id);
  const awayTeam = teams.get(row.equipo_visitante_id);
  const hasScore = row.goles_local !== null && row.goles_visitante !== null;

  const matchEnrichment = mapEnrichment(enrichment, row);

  return {
    id: `supabase-${row.id}`,
    season: season.nombre,
    competition: competition.nombre,
    round: formatRound(row.jornada, row.fase),
    date: formatMatchDate(row.fecha),
    status: row.estado ?? undefined,
    venue: row.estadio ?? undefined,
    referee: row.arbitro ?? undefined,
    homeTeam: {
      name: homeTeam?.nombre ?? "No disponible",
      logo: homeTeam?.escudo_url ?? undefined,
      score: row.goles_local ?? undefined,
    },
    awayTeam: {
      name: awayTeam?.nombre ?? "No disponible",
      logo: awayTeam?.escudo_url ?? undefined,
      score: row.goles_visitante ?? undefined,
    },
    scoreLabel: hasScore ? `${row.goles_local} - ${row.goles_visitante}` : "No disponible",
    ...matchEnrichment,
    source: "api",
  };
}

async function fetchMatchEnrichment(matchId: number, db = supabase): Promise<MatchEnrichment | undefined> {
  if (!db) {
    return undefined;
  }

  const [eventsResult, statisticsResult] = await Promise.all([
    db
      .from("eventos_partido")
      .select("tipo, minuto, minuto_extra, equipo_id, jugador, asistente, detalle")
      .eq("partido_id", matchId)
      .order("minuto", { ascending: true })
      .order("minuto_extra", { ascending: true }),
    db
      .from("estadisticas_partido")
      .select("corners_local, corners_visitante, posesion_local, posesion_visitante, tiros_local, tiros_visitante, tiros_arco_local, tiros_arco_visitante, faltas_local, faltas_visitante, offsides_local, offsides_visitante, amarillas_local, amarillas_visitante, rojas_local, rojas_visitante")
      .eq("partido_id", matchId)
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    events: eventsResult.error ? [] : eventsResult.data ?? [],
    statistics: statisticsResult.error ? null : statisticsResult.data,
  };
}

async function fetchSupabaseSeason(): Promise<SeasonGroup | undefined> {
  if (!supabase) {
    return undefined;
  }

  const { data: season, error: seasonError } = await supabase
    .from("temporadas")
    .select("id, nombre")
    .eq("nombre", "2022/23")
    .limit(1)
    .maybeSingle();
  if (seasonError || !season) {
    return undefined;
  }

  const { data: competition, error: competitionError } = await supabase
    .from("competiciones")
    .select("id, nombre")
    .eq("nombre", "LaLiga")
    .limit(1)
    .maybeSingle();
  if (competitionError || !competition) {
    return undefined;
  }

  const { data: matches, error: matchesError } = await supabase
    .from("partidos")
    .select("id, temporada_id, competicion_id, equipo_local_id, equipo_visitante_id, fecha, jornada, fase, goles_local, goles_visitante, estado, estadio, arbitro")
    .eq("temporada_id", season.id)
    .eq("competicion_id", competition.id)
    .order("fecha", { ascending: true });
  if (matchesError || !matches) {
    return undefined;
  }

  const teamIds = [...new Set(matches.flatMap((match) => [match.equipo_local_id, match.equipo_visitante_id]))];
  const { data: teams, error: teamsError } = await supabase
    .from("equipos")
    .select("id, nombre, pais, escudo_url")
    .in("id", teamIds);
  if (teamsError || !teams) {
    return undefined;
  }

  const teamMap = new Map(teams.map((team) => [team.id, team]));
  const enrichedMatch = matches.find((match) =>
    match.fecha.startsWith("2022-08-21")
    && teamMap.get(match.equipo_local_id)?.nombre === "Real Sociedad"
    && teamMap.get(match.equipo_visitante_id)?.nombre === "Barcelona",
  );
  const enrichment = enrichedMatch ? await fetchMatchEnrichment(enrichedMatch.id) : undefined;
  return {
    season: season.nombre,
    competitions: [
      {
        id: String(competition.id),
        name: competition.nombre,
        matches: matches.map((match) => mapSupabaseMatch(
          match,
          season,
          competition,
          teamMap,
          match.id === enrichedMatch?.id ? enrichment : undefined,
        )),
      },
    ],
  };
}

export async function getSeasonData(): Promise<SeasonGroup[]> {
  const supabaseSeason = await fetchSupabaseSeason();
  if (!supabaseSeason) {
    return MOCK_SEASONS;
  }

  const mockSeason = MOCK_SEASONS.find((season) => season.season === supabaseSeason.season);
  if (!mockSeason) {
    return [...MOCK_SEASONS, supabaseSeason];
  }

  return MOCK_SEASONS.map((season) =>
    season.season === supabaseSeason.season
      ? {
          ...season,
          competitions: season.competitions.map((competition) =>
            competition.name === "LaLiga"
              ? supabaseSeason.competitions[0]
              : competition,
          ),
        }
      : season,
  );
}

async function fetchSupabaseMatchById(matchId: number, db: SupabaseClient): Promise<Match | undefined> {
  const { data: match, error } = await db.from("partidos")
    .select("id, temporada_id, competicion_id, equipo_local_id, equipo_visitante_id, fecha, jornada, fase, goles_local, goles_visitante, estado, estadio, arbitro")
    .eq("id", matchId).maybeSingle();
  if (error) throw new Error(`Lectura del partido ${matchId}: ${error.message}`);
  if (!match) return undefined;

  const [season, competition, teams, enrichment] = await Promise.all([
    db.from("temporadas").select("id, nombre").eq("id", match.temporada_id).maybeSingle(),
    db.from("competiciones").select("id, nombre").eq("id", match.competicion_id).maybeSingle(),
    db.from("equipos").select("id, nombre, pais, escudo_url").in("id", [match.equipo_local_id, match.equipo_visitante_id]),
    fetchMatchEnrichment(matchId, db),
  ]);
  for (const result of [season, competition, teams]) {
    if (result.error) throw new Error(`Lectura del contexto del partido ${matchId}: ${result.error.message}`);
  }
  return mapSupabaseMatch(
    match,
    season.data ?? { id: match.temporada_id, nombre: "No disponible" },
    competition.data ?? { id: match.competicion_id, nombre: "No disponible" },
    new Map((teams.data ?? []).map((team: SupabaseTeam) => [team.id, team])),
    enrichment,
  );
}

export async function getMatchById(
  matchId: string,
  { db = supabase, loadSeasons = getSeasonData }: { db?: SupabaseClient | null; loadSeasons?: () => Promise<SeasonGroup[]> } = {},
): Promise<Match | undefined> {
  const internalId = /^(?:supabase-)?(\d+)$/.exec(matchId)?.[1];
  if (internalId) {
    const numericId = Number(internalId);
    if (!Number.isSafeInteger(numericId) || numericId < 1) return undefined;
    if (db) {
      const match = await fetchSupabaseMatchById(numericId, db);
      if (match) return match;
    }
    // An explicit Supabase ID cannot refer to a mock/API match.
    if (matchId.startsWith("supabase-")) return undefined;
  } else if (matchId.startsWith("supabase-")) {
    return undefined;
  }
  const seasons = await loadSeasons();

  for (const season of seasons) {
    for (const competition of season.competitions) {
      const found = competition.matches.find((match) => match.id === matchId);
      if (found) {
        return found;
      }
    }
  }

  return undefined;
}
