import { describe, expect, it } from "vitest";
import {
  emptySharedState,
  generateRoomCode,
  isValidRoomCode,
  mergeSharedStates,
  normalizeRoomCode,
  normalizeSharedState,
  type SharedState,
} from "./shared";
import type { Match, Player } from "./score";

const nat: Player = {
  id: "nat",
  name: "Natalie",
  color: "#f4c542",
  createdAt: 1,
};
const sam: Player = { id: "sam", name: "Sam", color: "#2456c8", createdAt: 2 };

function match(events: Match["events"]): Match {
  return {
    id: "m1",
    activityId: "pool",
    playerIds: ["nat", "sam"],
    startedAt: 100,
    endedAt: null,
    raceTo: null,
    events,
  };
}

function state(patch: Partial<SharedState>): SharedState {
  return { ...emptySharedState, players: [nat, sam], ...patch };
}

describe("room codes", () => {
  it("generates unguessable, valid codes", () => {
    const code = generateRoomCode();
    expect(isValidRoomCode(code)).toBe(true);
    expect(code.replace(/-/g, "")).toHaveLength(12);
    expect(generateRoomCode()).not.toBe(code);
  });

  it("normalizes pasted codes", () => {
    expect(normalizeRoomCode("  AbC-123 XyZ ")).toBe("abc-123xyz");
    expect(isValidRoomCode("short")).toBe(false);
  });
});

describe("shared state merge", () => {
  it("keeps wins and messages added on both devices at once", () => {
    const base = state({ matches: [match([])], activeMatchId: "m1" });
    const local = state({
      matches: [
        match([{ id: "e1", playerId: "nat", at: 110, recordedById: "nat" }]),
      ],
      activeMatchId: "m1",
      messages: [
        {
          id: "msg1",
          playerId: "nat",
          text: "Your move, champion",
          kind: "preset",
          at: 111,
        },
      ],
    });
    const remote = state({
      matches: [
        match([{ id: "e2", playerId: "sam", at: 112, recordedById: "sam" }]),
      ],
      activeMatchId: "m1",
      messages: [
        { id: "msg2", playerId: "sam", text: "♥", kind: "reaction", at: 113 },
      ],
    });

    const merged = mergeSharedStates(base, local, remote);
    expect(merged.matches[0].events.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(merged.messages.map((m) => m.id)).toEqual(["msg1", "msg2"]);
    expect(merged.activeMatchId).toBe("m1");
  });

  it("keeps a delete when the other side did not edit the item", () => {
    const entry = {
      id: "p1",
      playerId: "nat",
      points: 5,
      activityId: null,
      date: 100,
    };
    const base = state({ manualPoints: [entry] });
    const local = state({ manualPoints: [] });
    const remote = state({ manualPoints: [entry] });
    expect(mergeSharedStates(base, local, remote).manualPoints).toEqual([]);
  });

  it("keeps an edit that raced a delete instead of losing it", () => {
    const entry = {
      id: "p1",
      playerId: "nat",
      points: 5,
      activityId: null,
      date: 100,
    };
    const base = state({ manualPoints: [entry] });
    const local = state({ manualPoints: [] });
    const remote = state({ manualPoints: [{ ...entry, points: 9 }] });
    expect(mergeSharedStates(base, local, remote).manualPoints[0].points).toBe(
      9,
    );
  });

  it("normalizes legacy device-local state without messages", () => {
    const legacy = normalizeSharedState({ players: [nat], matches: [] });
    expect(legacy.messages).toEqual([]);
    expect(legacy.players).toHaveLength(1);
  });
});
