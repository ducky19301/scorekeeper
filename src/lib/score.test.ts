import { describe, expect, it } from "vitest";
import {
  awardsFor,
  emptyState,
  headToHead,
  leaderboard,
  matchWinner,
  playerStats,
  type Match,
  type ScoreState,
} from "./score";

let clock = 1_700_000_000_000;
function match(
  activityId: string,
  playerIds: string[],
  winners: string[],
  opts: Partial<Match> = {},
): Match {
  const startedAt = clock;
  const events = winners.map((playerId, i) => ({
    id: `e${clock}-${i}`,
    playerId,
    at: clock + i * 1000,
  }));
  clock += 100_000;
  return {
    id: `m${startedAt}`,
    activityId,
    playerIds,
    startedAt,
    endedAt: startedAt + 50_000,
    raceTo: null,
    events,
    ...opts,
  };
}

function state(matches: Match[], extra: Partial<ScoreState> = {}): ScoreState {
  return {
    ...emptyState,
    players: [
      { id: "nat", name: "Natalie", color: "#2456c8", createdAt: 1 },
      { id: "sam", name: "Sam", color: "#d63a2f", createdAt: 2 },
    ],
    matches,
    ...extra,
  };
}

describe("scoring and streak bonuses", () => {
  it("awards +1 at 3 straight, once per run", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["nat", "nat", "nat", "nat"]),
    ]);
    const stats = playerStats(s, "nat");
    expect(stats.basePoints).toBe(4);
    expect(stats.bonusPoints).toBe(1);
    expect(stats.totalPoints).toBe(5);
    expect(stats.currentStreak).toBe(4);
    expect(stats.bestStreak).toBe(4);
  });

  it("stacks milestones at 5 and 10, and re-earns after a reset", () => {
    const ten = Array(10).fill("nat") as string[];
    const s = state([
      match("pool", ["nat", "sam"], [...ten, "sam", "nat", "nat", "nat"]),
    ]);
    const stats = playerStats(s, "nat");
    // 10-run: +1 +2 +5 = 8; new 3-run: +1. Total bonus 9.
    expect(stats.bonusPoints).toBe(9);
    expect(stats.bestStreak).toBe(10);
    expect(stats.currentStreak).toBe(3);
  });

  it("opponent points reset the streak and count as losses", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["nat", "nat", "sam", "nat"]),
    ]);
    const stats = playerStats(s, "nat");
    expect(stats.currentStreak).toBe(1);
    expect(stats.losses).toBe(1);
    expect(stats.winPct).toBe(75);
    expect(stats.bonusPoints).toBe(0);
  });

  it("streaks carry across matches in chronological order", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["nat", "nat"]),
      match("darts", ["nat", "sam"], ["nat"]),
    ]);
    expect(playerStats(s, "nat").currentStreak).toBe(3);
    expect(playerStats(s, "nat").bonusPoints).toBe(1);
    // Per-activity view only counts that activity's sequence.
    expect(playerStats(s, "nat", "pool").currentStreak).toBe(2);
    expect(playerStats(s, "nat", "pool").bonusPoints).toBe(0);
  });
});

describe("added points", () => {
  it("count toward totals and Century Club but never fake wins or streaks", () => {
    const s = state([match("pool", ["nat", "sam"], ["nat"])], {
      manualPoints: [
        {
          id: "mp1",
          playerId: "nat",
          points: 99,
          activityId: "pool",
          date: clock,
        },
      ],
    });
    const stats = playerStats(s, "nat");
    expect(stats.manualPoints).toBe(99);
    expect(stats.totalPoints).toBe(100);
    expect(stats.wins).toBe(1);
    expect(stats.currentStreak).toBe(1);
    const awards = awardsFor(s, "nat");
    expect(awards.find((a) => a.id === "century-club")?.earned).toBe(true);
    expect(awards.find((a) => a.id === "hat-trick")?.earned).toBe(false);
    // Activity filter includes points attributed to that activity only.
    expect(playerStats(s, "nat", "pool").manualPoints).toBe(99);
    expect(playerStats(s, "nat", "darts").manualPoints).toBe(0);
  });
});

describe("awards", () => {
  it("unlocks First Win, Hat Trick and Clean Sweep from a 3-0", () => {
    const s = state([match("pool", ["nat", "sam"], ["nat", "nat", "nat"])]);
    const awards = awardsFor(s, "nat");
    expect(awards).toHaveLength(12);
    for (const id of ["first-win", "hat-trick", "clean-sweep"]) {
      expect(awards.find((a) => a.id === id)?.earned).toBe(true);
    }
    expect(awards.find((a) => a.id === "on-fire")?.earned).toBe(false);
    expect(awards.find((a) => a.id === "on-fire")?.progress).toBe(3);
  });

  it("Comeback Kid after losing 3 straight", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["sam", "sam", "sam", "nat"]),
    ]);
    expect(
      awardsFor(s, "nat").find((a) => a.id === "comeback-kid")?.earned,
    ).toBe(true);
  });

  it("All-Rounder across three activities", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["nat"]),
      match("darts", ["nat", "sam"], ["nat"]),
      match("cards", ["nat", "sam"], ["nat"]),
    ]);
    expect(
      awardsFor(s, "nat").find((a) => a.id === "all-rounder")?.earned,
    ).toBe(true);
  });
});

describe("matches, leaderboard, head-to-head", () => {
  it("race-to decides the winner even before the match is ended", () => {
    const m = match("pool", ["nat", "sam"], ["nat", "sam", "nat", "nat"], {
      raceTo: 3,
      endedAt: null,
    });
    expect(matchWinner(m)).toBe("nat");
  });

  it("tied finished match has no winner", () => {
    const m = match("pool", ["nat", "sam"], ["nat", "sam"]);
    expect(matchWinner(m)).toBeNull();
  });

  it("leaderboard sorts by total points including bonuses", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["sam", "sam", "sam", "nat", "nat"]),
    ]);
    const board = leaderboard(s);
    expect(board[0].playerId).toBe("sam"); // 3 wins + 1 bonus = 4
    expect(board[0].totalPoints).toBe(4);
    expect(board[1].totalPoints).toBe(2);
  });

  it("head-to-head tallies points and match wins", () => {
    const s = state([
      match("pool", ["nat", "sam"], ["nat", "nat", "sam"]),
      match("darts", ["nat", "sam"], ["sam", "sam"]),
    ]);
    const [row] = headToHead(s, "nat");
    expect(row.opponentId).toBe("sam");
    expect(row.pointsFor).toBe(2);
    expect(row.pointsAgainst).toBe(3);
    expect(row.matchWins).toBe(1);
    expect(row.matchLosses).toBe(1);
    expect(row.matches).toBe(2);
  });

  it("editing history recomputes totals (no stale points)", () => {
    const before = state([
      match("pool", ["nat", "sam"], ["nat", "nat", "nat"]),
    ]);
    expect(playerStats(before, "nat").totalPoints).toBe(4);
    const after: ScoreState = {
      ...before,
      matches: before.matches.map((m) => ({
        ...m,
        events: m.events.slice(0, 2),
      })),
    };
    expect(playerStats(after, "nat").totalPoints).toBe(2);
    expect(playerStats(after, "nat").bonusPoints).toBe(0);
  });
});
