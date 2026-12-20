// Shared Scorekeeper rooms on Cloudflare Pages Functions + Workers KV.
//
// One KV key per room (`room:<code>`) holds the whole shared document:
// players, matches, added points and messages. There is no login — the
// unguessable room code in the link is the key, which fits a scoreboard
// shared by exactly two people. Writes are version-checked with If-Match:
// a stale writer gets 409 plus the current document, merges on the client,
// and retries, so simultaneous updates do not clobber each other.
//
// KV is eventually consistent and has no compare-and-swap, so the version
// check is best-effort at the storage layer; the per-room in-isolate queue
// below serializes writers that land on the same isolate, and the client
// merge makes the rare cross-isolate race converge instead of losing data.

export interface RoomKv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface RoomEnv {
  SCOREKEEPER_KV?: RoomKv;
}

interface RoomDocument {
  version: number;
  updatedAt: number;
  state: Record<string, unknown>;
}

const EMPTY_STATE = {
  players: [],
  customActivities: [],
  matches: [],
  manualPoints: [],
  activeMatchId: null,
  messages: [],
};

const MAX_BODY_BYTES = 900_000;
const roomQueues = new Map<string, Promise<unknown>>();

function json(body: unknown, status = 200, version?: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(version === undefined ? {} : { etag: `"v${version}"` }),
    },
  });
}

function normalizeRoomCode(value: string | null): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function isValidRoomCode(value: string): boolean {
  return /^[a-z0-9][a-z0-9-]{5,31}$/.test(value);
}

function parseDocument(raw: string | null): RoomDocument {
  if (!raw) return { version: 0, updatedAt: 0, state: { ...EMPTY_STATE } };
  try {
    const parsed = JSON.parse(raw) as Partial<RoomDocument>;
    return {
      version:
        typeof parsed.version === "number" && parsed.version >= 0
          ? Math.floor(parsed.version)
          : 0,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
      state:
        parsed.state && typeof parsed.state === "object"
          ? (parsed.state as Record<string, unknown>)
          : { ...EMPTY_STATE },
    };
  } catch {
    return { version: 0, updatedAt: 0, state: { ...EMPTY_STATE } };
  }
}

function isValidState(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const state = value as Record<string, unknown>;
  const arrayFields = [
    "players",
    "customActivities",
    "matches",
    "manualPoints",
    "messages",
  ];
  for (const field of arrayFields) {
    if (state[field] !== undefined && !Array.isArray(state[field])) {
      return false;
    }
    if (Array.isArray(state[field]) && state[field].length > 5000) {
      return false;
    }
  }
  const messages = Array.isArray(state.messages) ? state.messages : [];
  return messages.every(
    (message) =>
      message &&
      typeof message === "object" &&
      typeof (message as { text?: unknown }).text === "string" &&
      (message as { text: string }).text.length <= 1000,
  );
}

function withRoomQueue<T>(room: string, work: () => Promise<T>): Promise<T> {
  const previous = roomQueues.get(room) ?? Promise.resolve();
  const next = previous.then(work, work);
  roomQueues.set(
    room,
    next.catch(() => undefined),
  );
  return next;
}

export async function handleRoomRequest(
  request: Request,
  env: RoomEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const room = normalizeRoomCode(url.searchParams.get("room"));
  if (!isValidRoomCode(room)) {
    return json({ error: "invalid_room" }, 400);
  }
  if (!env.SCOREKEEPER_KV) {
    return json({ error: "sync_not_configured" }, 503);
  }
  const kv = env.SCOREKEEPER_KV;
  const key = `room:${room}`;

  if (request.method === "GET") {
    const document = parseDocument(await kv.get(key));
    return json(document, 200, document.version);
  }

  if (request.method !== "PUT") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const ifMatch = request.headers.get("if-match") ?? "";
  const match = /^"?v(\d+)"?$/.exec(ifMatch.trim());
  if (!match) return json({ error: "if_match_required" }, 428);
  const expectedVersion = Number.parseInt(match[1], 10);

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return json({ error: "too_large" }, 413);
  }
  let payload: { state?: unknown };
  try {
    payload = JSON.parse(text) as { state?: unknown };
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!isValidState(payload.state)) {
    return json({ error: "invalid_state" }, 400);
  }
  const nextState = payload.state;

  return withRoomQueue(room, async () => {
    const current = parseDocument(await kv.get(key));
    if (current.version !== expectedVersion) {
      return json(current, 409, current.version);
    }
    const saved: RoomDocument = {
      version: current.version + 1,
      updatedAt: Date.now(),
      state: nextState,
    };
    await kv.put(key, JSON.stringify(saved));
    return json(saved, 200, saved.version);
  });
}

export const onRequest = async (context: {
  request: Request;
  env: RoomEnv;
}): Promise<Response> => handleRoomRequest(context.request, context.env);
