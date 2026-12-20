// Scorekeeper's scoring engine: pure functions over the shared room state.
// Everything shown in the app (points, streaks, bonuses, awards, records)
// is derived here from players + matches + added points, so editing or
// deleting history recomputes honestly instead of leaving stale totals.

export interface Player {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface Activity {
  id: string;
  name: string;
  icon: string;
  custom?: boolean;
}

export interface WinEvent {
  id: string;
  playerId: string;
  at: number;
  note?: string;
  /** Player whose device recorded the point (no-login identity). */
  recordedById?: string;
}

export interface Match {
  id: string;
  activityId: string;
  playerIds: string[];
  startedAt: number;
  endedAt: number | null;
  location?: string;
  note?: string;
  raceTo: number | null;
  events: WinEvent[];
  /** Player whose device started the match (no-login identity). */
  createdById?: string;
}

export interface ManualPoints {
  id: string;
  playerId: string;
  points: number;
  activityId: string | null;
  note?: string;
  date: number;
  /** Player whose device added these points (no-login identity). */
  addedById?: string;
}

export interface ScoreState {
  players: Player[];
  customActivities: Activity[];
  matches: Match[];
  manualPoints: ManualPoints[];
  activeMatchId: string | null;
}

export const emptyState: ScoreState = {
  players: [],
  customActivities: [],
  matches: [],
  manualPoints: [],
  activeMatchId: null,
};

export const BUILT_IN_ACTIVITIES: Activity[] = [
  { id: "pool", name: "Pool", icon: "circle-dot" },
  { id: "darts", name: "Darts", icon: "target" },
  { id: "cards", name: "Cards", icon: "spade" },
  { id: "cornhole", name: "Cornhole", icon: "disc" },
  { id: "bowling", name: "Bowling", icon: "pin" },
  { id: "ping-pong", name: "Ping Pong", icon: "table" },
  { id: "board-games", name: "Board Games", icon: "dices" },
];

export const PLAYER_COLORS = [
  "#f4c542", // gold
  "#2456c8", // blue
  "#d63a2f", // red
  "#6b3fa0", // purple
  "#e07b2a", // orange
  "#1e8a5a", // green
  "#8a2d3b", // maroon
  "#222222", // black
  "#e75480", // pink
  "#2a9db8", // teal
];

export function allActivities(state: ScoreState): Activity[] {
  return [...BUILT_IN_ACTIVITIES, ...state.customActivities];
}

export function activityById(
  state: ScoreState,
  id: string | null,
): Activity | null {
  if (!id) return null;
  return allActivities(state).find((a) => a.id === id) ?? null;
}

export function playerById(state: ScoreState, id: string): Player | null {
  return state.players.find((p) => p.id === id) ?? null;
}

/** Streak milestone -> bonus points, awarded once each time a run reaches it. */
export const STREAK_BONUSES: Record<number, number> = { 3: 1, 5: 2, 10: 5 };

export interface PlayerStats {
  playerId: string;
  /** Points from recorded wins (1 per win). */
  basePoints: number;
  /** Bonus points earned from streak milestones. */
  bonusPoints: number;
  /** Points added by hand (already accumulated). */
  manualPoints: number;
  totalPoints: number;
  wins: number;
  losses: number;
  winPct: number;
  currentStreak: number;
  bestStreak: number;
  matchesPlayed: number;
  matchWins: number;
  awardsEarned: number;
}

interface TimedEvent {
  match: Match;
  event: WinEvent;
  order: number;
}

/** All win events in chronological order (stable for equal timestamps). */
function chronologicalEvents(state: ScoreState): TimedEvent[] {
  const out: TimedEvent[] = [];
  let order = 0;
  for (const match of state.matches) {
    for (const event of match.events) {
      out.push({ match, event, order: order++ });
    }
  }
  out.sort((a, b) => a.event.at - b.event.at || a.order - b.order);
  return out;
}

export function matchScore(match: Match): Map<string, number> {
  const score = new Map<string, number>();
  for (const id of match.playerIds) score.set(id, 0);
  for (const event of match.events) {
    score.set(event.playerId, (score.get(event.playerId) ?? 0) + 1);
  }
  return score;
}

/** Winner of a finished match: race target reached, else sole top scorer. */
export function matchWinner(match: Match): string | null {
  const score = matchScore(match);
  if (match.raceTo) {
    for (const [id, pts] of score) if (pts >= match.raceTo) return id;
  }
  if (!match.endedAt) return null;
  let best: string | null = null;
  let bestPts = 0;
  let tied = false;
  for (const [id, pts] of score) {
    if (pts > bestPts) {
      best = id;
      bestPts = pts;
      tied = false;
    } else if (pts === bestPts && pts > 0) {
      tied = true;
    }
  }
  return tied ? null : best;
}

interface StreakRun {
  current: number;
  best: number;
  bonus: number;
  /** Bonus points attributed per activity id. */
  bonusByActivity: Map<string, number>;
  comeback: boolean;
}

/**
 * Walk one player's point sequence. A point they win extends the streak;
 * a point an opponent wins in a match they're playing resets it. Bonus
 * points land the moment a run reaches 3 / 5 / 10 straight.
 */
function streakRun(
  state: ScoreState,
  playerId: string,
  activityId?: string,
): StreakRun {
  let current = 0;
  let best = 0;
  let bonus = 0;
  let lossesSinceWin = 0;
  let comeback = false;
  const bonusByActivity = new Map<string, number>();
  for (const { match, event } of chronologicalEvents(state)) {
    if (!match.playerIds.includes(playerId)) continue;
    if (activityId && match.activityId !== activityId) continue;
    if (event.playerId === playerId) {
      if (lossesSinceWin >= 3) comeback = true;
      lossesSinceWin = 0;
      current += 1;
      best = Math.max(best, current);
      const award = STREAK_BONUSES[current];
      if (award) {
        bonus += award;
        bonusByActivity.set(
          match.activityId,
          (bonusByActivity.get(match.activityId) ?? 0) + award,
        );
      }
    } else {
      current = 0;
      lossesSinceWin += 1;
    }
  }
  return { current, best, bonus, bonusByActivity, comeback };
}

function rawStats(
  state: ScoreState,
  playerId: string,
  activityId?: string,
): Omit<PlayerStats, "awardsEarned"> {
  let wins = 0;
  let losses = 0;
  let matchesPlayed = 0;
  let matchWins = 0;
  for (const match of state.matches) {
    if (!match.playerIds.includes(playerId)) continue;
    if (activityId && match.activityId !== activityId) continue;
    if (match.events.length > 0 || match.endedAt) matchesPlayed += 1;
    if (matchWinner(match) === playerId) matchWins += 1;
    for (const event of match.events) {
      if (event.playerId === playerId) wins += 1;
      else losses += 1;
    }
  }
  const run = streakRun(state, playerId, activityId);
  const manual = state.manualPoints
    .filter(
      (m) =>
        m.playerId === playerId && (!activityId || m.activityId === activityId),
    )
    .reduce((sum, m) => sum + m.points, 0);
  const decided = wins + losses;
  return {
    playerId,
    basePoints: wins,
    bonusPoints: run.bonus,
    manualPoints: manual,
    totalPoints: wins + run.bonus + manual,
    wins,
    losses,
    winPct: decided === 0 ? 0 : Math.round((wins / decided) * 100),
    currentStreak: run.current,
    bestStreak: run.best,
    matchesPlayed,
    matchWins,
  };
}

export function playerStats(
  state: ScoreState,
  playerId: string,
  activityId?: string,
): PlayerStats {
  const raw = rawStats(state, playerId, activityId);
  return {
    ...raw,
    awardsEarned: activityId
      ? 0
      : awardsFor(state, playerId).filter((a) => a.earned).length,
  };
}

export function leaderboard(
  state: ScoreState,
  activityId?: string,
): PlayerStats[] {
  return state.players
    .map((p) => playerStats(state, p.id, activityId))
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.wins - a.wins ||
        b.bestStreak - a.bestStreak,
    );
}

export interface Award {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  progress: number;
  goal: number;
}

export function awardsFor(state: ScoreState, playerId: string): Award[] {
  const stats = rawStats(state, playerId);
  const run = streakRun(state, playerId);
  const totalPoints = stats.totalPoints;

  const activitiesWon = new Set<string>();
  const winsVsOpponent = new Map<string, number>();
  const opponents = new Set<string>();
  let cleanSweep = false;
  for (const match of state.matches) {
    if (!match.playerIds.includes(playerId)) continue;
    for (const id of match.playerIds) {
      if (id !== playerId) opponents.add(id);
    }
    const score = matchScore(match);
    const mine = score.get(playerId) ?? 0;
    if (mine > 0) activitiesWon.add(match.activityId);
    if (
      match.endedAt &&
      mine >= 3 &&
      match.playerIds.every(
        (id) => id === playerId || (score.get(id) ?? 0) === 0,
      )
    ) {
      cleanSweep = true;
    }
    for (const event of match.events) {
      if (event.playerId !== playerId) continue;
      for (const id of match.playerIds) {
        if (id !== playerId) {
          winsVsOpponent.set(id, (winsVsOpponent.get(id) ?? 0) + 1);
        }
      }
    }
  }
  const bestRival = Math.max(0, ...winsVsOpponent.values());

  const defs: Array<Omit<Award, "earned">> = [
    {
      id: "first-win",
      name: "First Win",
      description: "Win your first point",
      icon: "sparkles",
      progress: Math.min(stats.wins, 1),
      goal: 1,
    },
    {
      id: "hat-trick",
      name: "Hat Trick",
      description: "Win 3 points in a row",
      icon: "flame",
      progress: Math.min(run.best, 3),
      goal: 3,
    },
    {
      id: "on-fire",
      name: "On Fire",
      description: "Win 5 points in a row",
      icon: "flame-kindling",
      progress: Math.min(run.best, 5),
      goal: 5,
    },
    {
      id: "unstoppable",
      name: "Unstoppable",
      description: "Win 10 points in a row",
      icon: "zap",
      progress: Math.min(run.best, 10),
      goal: 10,
    },
    {
      id: "comeback-kid",
      name: "Comeback Kid",
      description: "Win a point after losing 3 in a row",
      icon: "undo",
      progress: run.comeback ? 1 : 0,
      goal: 1,
    },
    {
      id: "century-club",
      name: "Century Club",
      description: "Reach 100 total points",
      icon: "gem",
      progress: Math.min(totalPoints, 100),
      goal: 100,
    },
    {
      id: "rival",
      name: "Favorite Rival",
      description: "Win 10 points against the same beloved opponent",
      icon: "swords",
      progress: Math.min(bestRival, 10),
      goal: 10,
    },
    {
      id: "all-rounder",
      name: "All-Rounder",
      description: "Win points in 3 different activities",
      icon: "shapes",
      progress: Math.min(activitiesWon.size, 3),
      goal: 3,
    },
    {
      id: "clean-sweep",
      name: "Clean Sweep",
      description: "Win a match 3–0 or better without conceding a point",
      icon: "broom",
      progress: cleanSweep ? 1 : 0,
      goal: 1,
    },
    {
      id: "sharpshooter",
      name: "Sharpshooter",
      description: "Win 25 points",
      icon: "crosshair",
      progress: Math.min(stats.wins, 25),
      goal: 25,
    },
    {
      id: "match-veteran",
      name: "Match Veteran",
      description: "Play 10 matches",
      icon: "medal",
      progress: Math.min(stats.matchesPlayed, 10),
      goal: 10,
    },
    {
      id: "crowd-favorite",
      name: "Crowd Favorite",
      description: "Play against 5 different people (still one favorite)",
      icon: "users",
      progress: Math.min(opponents.size, 5),
      goal: 5,
    },
  ];
  return defs.map((d) => ({ ...d, earned: d.progress >= d.goal }));
}

export interface HeadToHead {
  opponentId: string;
  pointsFor: number;
  pointsAgainst: number;
  matchWins: number;
  matchLosses: number;
  matches: number;
}

export function headToHead(state: ScoreState, playerId: string): HeadToHead[] {
  const map = new Map<string, HeadToHead>();
  for (const match of state.matches) {
    if (!match.playerIds.includes(playerId)) continue;
    const score = matchScore(match);
    const winner = matchWinner(match);
    for (const opponentId of match.playerIds) {
      if (opponentId === playerId) continue;
      const row = map.get(opponentId) ?? {
        opponentId,
        pointsFor: 0,
        pointsAgainst: 0,
        matchWins: 0,
        matchLosses: 0,
        matches: 0,
      };
      row.pointsFor += score.get(playerId) ?? 0;
      row.pointsAgainst += score.get(opponentId) ?? 0;
      if (match.events.length > 0 || match.endedAt) row.matches += 1;
      if (winner === playerId) row.matchWins += 1;
      if (winner === opponentId) row.matchLosses += 1;
      map.set(opponentId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.matches - a.matches);
}

export interface ActivityRecords {
  activity: Activity;
  standings: PlayerStats[];
  mostWins: PlayerStats | null;
  bestStreak: PlayerStats | null;
  mostPoints: PlayerStats | null;
  matchesPlayed: number;
}

export function activityRecords(state: ScoreState): ActivityRecords[] {
  return allActivities(state)
    .map((activity) => {
      const standings = leaderboard(state, activity.id).filter(
        (s) => s.matchesPlayed > 0 || s.manualPoints > 0,
      );
      const by = (pick: (s: PlayerStats) => number) =>
        standings.length
          ? [...standings].sort((a, b) => pick(b) - pick(a))[0]
          : null;
      return {
        activity,
        standings,
        mostWins: by((s) => s.wins),
        bestStreak: by((s) => s.bestStreak),
        mostPoints: by((s) => s.totalPoints),
        matchesPlayed: state.matches.filter(
          (m) =>
            m.activityId === activity.id && (m.events.length > 0 || m.endedAt),
        ).length,
      };
    })
    .filter((r) => r.matchesPlayed > 0 || r.standings.length > 0);
}

export function bestActivity(
  state: ScoreState,
  playerId: string,
): { activity: Activity; stats: PlayerStats } | null {
  let best: { activity: Activity; stats: PlayerStats } | null = null;
  for (const activity of allActivities(state)) {
    const stats = playerStats(state, playerId, activity.id);
    if (stats.wins === 0) continue;
    if (!best || stats.wins > best.stats.wins) best = { activity, stats };
  }
  return best;
}

export function shareText(state: ScoreState, match: Match): string {
  const activity = activityById(state, match.activityId);
  const score = matchScore(match);
  const lines = match.playerIds
    .map((id) => ({
      name: playerById(state, id)?.name ?? "Player",
      pts: score.get(id) ?? 0,
    }))
    .sort((a, b) => b.pts - a.pts)
    .map((r) => `${r.name} ${r.pts}`)
    .join(" · ");
  const date = new Date(match.startedAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const where = match.location ? ` at ${match.location}` : "";
  return `${activity?.name ?? "Match"} — ${lines} (${date}${where}). Bragging rights earned, love intact.`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
