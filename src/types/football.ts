export type MatchTeamSide = "home" | "away";

export interface TeamInfo {
  name: string;
  shortName?: string;
  logo?: string;
  score?: string | number;
}

export interface GoalEvent {
  player: string;
  minute: string;
  team: MatchTeamSide;
  assist?: string;
  detail?: string;
  ownGoal?: boolean;
  penalty?: boolean;
}

export interface ScoreSummary {
  home: string | number;
  away: string | number;
}

export interface MatchStatSet {
  home: string | number;
  away: string | number;
}

export interface Match {
  id: string;
  season: string;
  competition: string;
  round: string;
  date: string;
  status?: string;
  venue?: string;
  referee?: string;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  scoreLabel: string;
  goals: GoalEvent[];
  yellowCards?: { home: string | number; away: string | number; notes?: string[] };
  redCards?: { home: string | number; away: string | number; notes?: string[] };
  corners?: ScoreSummary;
  possession?: ScoreSummary;
  shots?: ScoreSummary;
  shotsOnTarget?: ScoreSummary;
  fouls?: ScoreSummary;
  offsides?: ScoreSummary;
  lineups?: { home: string[]; away: string[] } | null;
  source: "api" | "mock";
  notes?: string;
}

export interface CompetitionSummary {
  id: string;
  name: string;
  matches: Match[];
}

export interface SeasonGroup {
  season: string;
  competitions: CompetitionSummary[];
}
