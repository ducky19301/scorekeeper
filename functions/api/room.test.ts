import { describe, expect, it } from "vitest";
import { handleRoomRequest, type RoomKv } from "./room";

class MemoryKv implements RoomKv {
  values = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }
  async put(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

const room = "abcd-efgh-jkmn";
const state = {
  players: [{ id: "nat", name: "Natalie", color: "#f4c542", createdAt: 1 }],
  customActivities: [],
  matches: [],
  manualPoints: [],
  activeMatchId: null,
  messages: [
    {
      id: "m1",
      playerId: "nat",
      text: "Still love you even when you win",
      kind: "preset",
      at: 123,
    },
  ],
};

function put(version: number, body: unknown): Request {
  return new Request(`https://scorekeeper.example/api/room?room=${room}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      "if-match": `"v${version}"`,
    },
    body: JSON.stringify(body),
  });
}

describe("room API", () => {
  it("starts empty, saves with a version check, and serves the same room", async () => {
    const kv = new MemoryKv();
    const env = { SCOREKEEPER_KV: kv };

    const empty = await handleRoomRequest(
      new Request(`https://scorekeeper.example/api/room?room=${room}`),
      env,
    );
    expect(empty.status).toBe(200);
    expect(empty.headers.get("etag")).toBe('"v0"');
    expect((await empty.json()).state.messages).toEqual([]);

    const saved = await handleRoomRequest(put(0, { state }), env);
    expect(saved.status).toBe(200);
    expect(saved.headers.get("etag")).toBe('"v1"');

    const fetched = await handleRoomRequest(
      new Request(`https://scorekeeper.example/api/room?room=${room}`),
      env,
    );
    const document = await fetched.json();
    expect(document.version).toBe(1);
    expect(document.state.messages[0].text).toContain("Still love you");
  });

  it("returns 409 with the current document for a stale writer", async () => {
    const kv = new MemoryKv();
    const env = { SCOREKEEPER_KV: kv };
    await handleRoomRequest(put(0, { state }), env);

    const stale = await handleRoomRequest(
      put(0, { state: { ...state, messages: [] } }),
      env,
    );
    expect(stale.status).toBe(409);
    expect((await stale.json()).version).toBe(1);
  });

  it("requires If-Match and reports missing KV binding as setup-needed", async () => {
    const kv = new MemoryKv();
    const noVersion = await handleRoomRequest(
      new Request(`https://scorekeeper.example/api/room?room=${room}`, {
        method: "PUT",
        body: JSON.stringify({ state }),
      }),
      { SCOREKEEPER_KV: kv },
    );
    expect(noVersion.status).toBe(428);

    const unconfigured = await handleRoomRequest(
      new Request(`https://scorekeeper.example/api/room?room=${room}`),
      {},
    );
    expect(unconfigured.status).toBe(503);
    expect((await unconfigured.json()).error).toBe("sync_not_configured");
  });
});
