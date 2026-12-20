import {
  emptyState,
  type Activity,
  type ManualPoints,
  type Match,
  type Player,
  type ScoreState,
} from "./score";

export type MessageKind = "text" | "reaction" | "preset";

export interface ChatMessage {
  id: string;
  playerId: string;
  text: string;
  kind: MessageKind;
  at: number;
}

/** Everything two people sharing one Scorekeeper link see together. */
export interface SharedState extends ScoreState {
  messages: ChatMessage[];
}

export interface RoomDocument {
  version: number;
  updatedAt: number;
  state: SharedState;
}

export const emptySharedState: SharedState = {
  ...emptyState,
  messages: [],
};

export const MESSAGE_PRESETS = [
  "Your move, champion",
  "Still love you even when you win",
  "Rematch? Loser makes tea",
  "That streak looks good on you",
  "I'm coming for that trophy, sweetheart",
  "Win or lose, you're my favorite opponent",
] as const;

export const MESSAGE_REACTIONS = [
  { id: "heart", label: "Heart", text: "♥" },
  { id: "fire", label: "Fire", text: "🔥" },
  { id: "trophy", label: "Trophy", text: "🏆" },
  { id: "kiss", label: "Kiss", text: "💋" },
] as const;

const ROOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * A room code is the key to the shared scoreboard: anyone with the full
 * link can see and update it, so codes are long and unguessable rather
 * than cute. No account or password sits behind it.
 */
export function generateRoomCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map(
    (byte) => ROOM_ALPHABET[byte % ROOM_ALPHABET.length],
  );
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8).join("")}`;
}

export function normalizeRoomCode(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isValidRoomCode(value: string): boolean {
  return /^[a-z0-9][a-z0-9-]{5,31}$/.test(value);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Tolerate older/device-local documents and partial payloads. */
export function normalizeSharedState(value: unknown): SharedState {
  const raw = (value ?? {}) as Partial<SharedState>;
  return {
    players: asArray<Player>(raw.players),
    customActivities: asArray<Activity>(raw.customActivities),
    matches: asArray<Match>(raw.matches).map((match) => ({
      ...match,
      playerIds: asArray<string>(match.playerIds),
      events: asArray(match.events),
      endedAt: match.endedAt ?? null,
      raceTo: match.raceTo ?? null,
    })),
    manualPoints: asArray<ManualPoints>(raw.manualPoints),
    activeMatchId: raw.activeMatchId ?? null,
    messages: asArray<ChatMessage>(raw.messages)
      .filter(
        (message) =>
          typeof message?.id === "string" &&
          typeof message?.playerId === "string" &&
          typeof message?.text === "string",
      )
      .map((message) => ({
        ...message,
        kind: (message.kind === "reaction" || message.kind === "preset"
          ? message.kind
          : "text") as MessageKind,
        at: typeof message.at === "number" ? message.at : 0,
      }))
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
  };
}

export function normalizeRoomDocument(value: unknown): RoomDocument {
  const raw = (value ?? {}) as Partial<RoomDocument>;
  return {
    version:
      typeof raw.version === "number" && raw.version >= 0
        ? Math.floor(raw.version)
        : 0,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
    state: normalizeSharedState(raw.state),
  };
}

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type Identified = { id: string };

function mergeCollection<T extends Identified>(
  base: T[],
  local: T[],
  remote: T[],
  mergeBothChanged: (baseItem: T, localItem: T, remoteItem: T) => T = (
    _baseItem,
    localItem,
  ) => localItem,
): T[] {
  const baseById = new Map(base.map((item) => [item.id, item]));
  const localById = new Map(local.map((item) => [item.id, item]));
  const remoteById = new Map(remote.map((item) => [item.id, item]));
  const ids: string[] = [];
  for (const item of [...base, ...local, ...remote]) {
    if (!ids.includes(item.id)) ids.push(item.id);
  }

  const merged: T[] = [];
  for (const id of ids) {
    const baseItem = baseById.get(id);
    const localItem = localById.get(id);
    const remoteItem = remoteById.get(id);

    if (!baseItem) {
      // Added on one or both devices while they were apart: keep both.
      if (localItem && remoteItem && !equal(localItem, remoteItem)) {
        merged.push(mergeBothChanged(localItem, localItem, remoteItem));
      } else if (localItem ?? remoteItem) {
        merged.push((localItem ?? remoteItem) as T);
      }
      continue;
    }

    if (!localItem && !remoteItem) continue; // deleted on both
    if (!localItem) {
      // Deleted locally. Keep the remote copy only if it was also edited,
      // so a delete racing an edit does not silently lose the edit.
      if (remoteItem && !equal(baseItem, remoteItem)) merged.push(remoteItem);
      continue;
    }
    if (!remoteItem) {
      if (!equal(baseItem, localItem)) merged.push(localItem);
      continue;
    }

    const localChanged = !equal(baseItem, localItem);
    const remoteChanged = !equal(baseItem, remoteItem);
    if (localChanged && remoteChanged && !equal(localItem, remoteItem)) {
      merged.push(mergeBothChanged(baseItem, localItem, remoteItem));
    } else {
      merged.push(localChanged ? localItem : remoteItem);
    }
  }
  return merged;
}

function mergeMatch(base: Match, local: Match, remote: Match): Match {
  // Points are append-only facts with their own ids, so union them even
  // when both phones recorded wins in the same match at the same time.
  const events = mergeCollection(base.events, local.events, remote.events);
  const playerIds = [
    ...new Set([...local.playerIds, ...remote.playerIds]),
  ].filter(
    (id) =>
      // Respect a player removed from the match on either side unless the
      // other side recorded a point for them in the meantime.
      (local.playerIds.includes(id) && remote.playerIds.includes(id)) ||
      events.some((event) => event.playerId === id) ||
      !base.playerIds.includes(id),
  );
  const scalarSource =
    (remote.endedAt ?? 0) > (local.endedAt ?? 0) ? remote : local;
  return {
    ...scalarSource,
    id: base.id,
    playerIds,
    events: events.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
    endedAt:
      local.endedAt && remote.endedAt
        ? Math.max(local.endedAt, remote.endedAt)
        : (local.endedAt ?? remote.endedAt),
  };
}

/**
 * Three-way merge used when a version-checked write loses the race:
 * start from the last state both devices agreed on (`base`), then keep
 * additions and edits from both sides instead of clobbering either.
 */
export function mergeSharedStates(
  baseInput: SharedState,
  localInput: SharedState,
  remoteInput: SharedState,
): SharedState {
  const base = normalizeSharedState(baseInput);
  const local = normalizeSharedState(localInput);
  const remote = normalizeSharedState(remoteInput);

  const players = mergeCollection(base.players, local.players, remote.players);
  const playerIds = new Set(players.map((player) => player.id));
  const customActivities = mergeCollection(
    base.customActivities,
    local.customActivities,
    remote.customActivities,
  );
  const matches = mergeCollection(
    base.matches,
    local.matches,
    remote.matches,
    mergeMatch,
  )
    .map((match) => ({
      ...match,
      playerIds: match.playerIds.filter((id) => playerIds.has(id)),
      events: match.events.filter((event) => playerIds.has(event.playerId)),
    }))
    .filter((match) => match.playerIds.length > 0)
    .sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  const manualPoints = mergeCollection(
    base.manualPoints,
    local.manualPoints,
    remote.manualPoints,
  ).filter((entry) => playerIds.has(entry.playerId));
  const messages = mergeCollection(
    base.messages,
    local.messages,
    remote.messages,
  ).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));

  const activeCandidates = [local.activeMatchId, remote.activeMatchId].filter(
    (id): id is string =>
      !!id && matches.some((match) => match.id === id && !match.endedAt),
  );
  const activeMatchId =
    local.activeMatchId !== base.activeMatchId
      ? (activeCandidates.find((id) => id === local.activeMatchId) ??
        activeCandidates[0] ??
        null)
      : (activeCandidates.find((id) => id === remote.activeMatchId) ??
        activeCandidates[0] ??
        null);

  return {
    players,
    customActivities,
    matches,
    manualPoints,
    activeMatchId,
    messages,
  };
}
