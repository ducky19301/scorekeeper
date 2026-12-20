import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  awardsFor,
  uid,
  type Activity,
  type ManualPoints,
  type Match,
  type Player,
} from "./score";
import {
  emptySharedState,
  generateRoomCode,
  isValidRoomCode,
  mergeSharedStates,
  normalizeRoomCode,
  normalizeRoomDocument,
  normalizeSharedState,
  type ChatMessage,
  type MessageKind,
  type RoomDocument,
  type SharedState,
} from "./shared";

const LAST_ROOM_KEY = "scorekeeper.lastRoom.v1";
const LEGACY_STATE_KEY = "scorekeeper.state.v1";
const POLL_MS = 4000;

export type SyncStatus =
  "loading" | "synced" | "syncing" | "offline" | "setup-needed" | "error";

export interface AwardUnlock {
  playerName: string;
  awardName: string;
}

interface CachedRoom {
  version: number;
  /** Last state agreed with the server, for three-way merge after reload. */
  baseState: SharedState;
  state: SharedState;
  pending: boolean;
}

interface Store {
  state: SharedState;
  loaded: boolean;
  roomCode: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  identityPlayerId: string | null;
  unlocks: AwardUnlock[];
  clearUnlocks: () => void;
  createRoom: () => string;
  joinRoom: (code: string) => boolean;
  leaveRoom: () => void;
  setIdentity: (playerId: string | null) => void;
  retrySync: () => void;
  shareUrl: () => string;
  sendMessage: (text: string, kind?: MessageKind) => void;
  addPlayer: (name: string, color: string) => Player;
  updatePlayer: (id: string, patch: Partial<Player>) => void;
  removePlayer: (id: string) => void;
  addActivity: (name: string) => Activity;
  startMatch: (input: {
    activityId: string;
    playerIds: string[];
    raceTo: number | null;
    location?: string;
    note?: string;
  }) => Match;
  recordWin: (matchId: string, playerId: string, note?: string) => void;
  undoWin: (matchId: string) => void;
  endMatch: (matchId: string) => void;
  updateMatch: (id: string, patch: Partial<Match>) => void;
  deleteMatch: (id: string) => void;
  addManualPoints: (input: Omit<ManualPoints, "id" | "addedById">) => void;
  updateManualPoints: (id: string, patch: Partial<ManualPoints>) => void;
  deleteManualPoints: (id: string) => void;
  exportData: () => string;
  deleteAll: () => void;
}

const StoreContext = createContext<Store | null>(null);

function cacheKey(roomCode: string): string {
  return `scorekeeper.room.${roomCode}.v1`;
}

function identityKey(roomCode: string): string {
  return `scorekeeper.identity.${roomCode}.v1`;
}

function readCache(roomCode: string): CachedRoom | null {
  try {
    const raw = localStorage.getItem(cacheKey(roomCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedRoom>;
    const state = normalizeSharedState(parsed.state);
    return {
      version: typeof parsed.version === "number" ? parsed.version : 0,
      baseState: parsed.baseState
        ? normalizeSharedState(parsed.baseState)
        : state,
      state,
      pending: parsed.pending === true,
    };
  } catch {
    return null;
  }
}

function writeCache(roomCode: string, cache: CachedRoom): void {
  try {
    localStorage.setItem(cacheKey(roomCode), JSON.stringify(cache));
  } catch {
    // Storage full/blocked: the in-memory state still works this session.
  }
}

function roomFromUrl(): string | null {
  const code = normalizeRoomCode(
    new URLSearchParams(window.location.search).get("room"),
  );
  return isValidRoomCode(code) ? code : null;
}

function setRoomInUrl(roomCode: string | null): void {
  const url = new URL(window.location.href);
  if (roomCode) url.searchParams.set("room", roomCode);
  else url.searchParams.delete("room");
  window.history.replaceState(null, "", url);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SharedState>(emptySharedState);
  const [loaded, setLoaded] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [identityPlayerId, setIdentityPlayerId] = useState<string | null>(null);
  const [unlocks, setUnlocks] = useState<AwardUnlock[]>([]);

  const stateRef = useRef(state);
  const roomRef = useRef<string | null>(null);
  const baseRef = useRef<RoomDocument>({
    version: 0,
    updatedAt: 0,
    state: emptySharedState,
  });
  const dirtyRef = useRef(false);
  const pushingRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const identityRef = useRef<string | null>(null);
  const roomGenerationRef = useRef(0);
  const pushNowRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const celebrate = useCallback((prev: SharedState, next: SharedState) => {
    const fresh: AwardUnlock[] = [];
    for (const player of next.players) {
      const before = new Set(
        awardsFor(prev, player.id)
          .filter((a) => a.earned)
          .map((a) => a.id),
      );
      for (const award of awardsFor(next, player.id)) {
        if (award.earned && !before.has(award.id)) {
          fresh.push({ playerName: player.name, awardName: award.name });
        }
      }
    }
    if (fresh.length) setUnlocks(fresh);
  }, []);

  const persistCache = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    writeCache(room, {
      version: baseRef.current.version,
      baseState: baseRef.current.state,
      state: stateRef.current,
      pending: dirtyRef.current,
    });
  }, []);

  const applyLocal = useCallback(
    (next: SharedState, options?: { celebrate?: boolean }) => {
      const prev = stateRef.current;
      if (options?.celebrate !== false) celebrate(prev, next);
      stateRef.current = next;
      setState(next);
      persistCache();
    },
    [celebrate, persistCache],
  );

  const pushNow = useCallback(async (): Promise<void> => {
    const room = roomRef.current;
    const generation = roomGenerationRef.current;
    if (!room || pushingRef.current || !dirtyRef.current) return;
    pushingRef.current = true;
    setSyncStatus("syncing");
    try {
      // Loop: a conflict merges and retries; edits made mid-write go next.
      for (let attempt = 0; attempt < 8 && dirtyRef.current; attempt += 1) {
        const snapshot = stateRef.current;
        const base = baseRef.current;
        const response = await fetch(
          `/api/room?room=${encodeURIComponent(room)}`,
          {
            method: "PUT",
            headers: {
              "content-type": "application/json",
              "if-match": `"v${base.version}"`,
            },
            body: JSON.stringify({ state: snapshot }),
          },
        );

        if (generation !== roomGenerationRef.current) return;
        if (response.status === 409) {
          const remote = normalizeRoomDocument(await response.json());
          if (remote.version < base.version) {
            // KV read a stale copy. Keep the local edits queued and retry
            // shortly instead of merging backwards over newer data.
            setSyncStatus("syncing");
            window.setTimeout(() => void pushNowRef.current(), 2000);
            return;
          }
          const merged = mergeSharedStates(
            base.state,
            stateRef.current,
            remote.state,
          );
          baseRef.current = remote;
          applyLocal(merged);
          dirtyRef.current = true;
          persistCache();
          continue;
        }
        if (response.status === 503) {
          setSyncStatus("setup-needed");
          setSyncError(
            "Shared sync is not switched on yet. Your changes are saved on this device and will sync once it is.",
          );
          return;
        }
        if (!response.ok) {
          throw new Error(`Sync failed (${response.status})`);
        }

        const saved = normalizeRoomDocument(await response.json());
        baseRef.current = saved;
        setLastSyncedAt(Date.now());
        setSyncError(null);
        if (stateRef.current === snapshot) {
          dirtyRef.current = false;
          // Adopt the server's normalized copy without losing identity.
          applyLocal(saved.state, { celebrate: false });
        }
        persistCache();
      }
      if (!dirtyRef.current) setSyncStatus("synced");
    } catch {
      setSyncStatus(navigator.onLine ? "error" : "offline");
      setSyncError(
        "Couldn't reach the shared scoreboard. Changes are saved here and will sync when the connection is back.",
      );
      persistCache();
    } finally {
      pushingRef.current = false;
    }
  }, [applyLocal, persistCache]);

  useEffect(() => {
    pushNowRef.current = pushNow;
  }, [pushNow]);

  const schedulePush = useCallback(() => {
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      void pushNow();
    }, 250);
  }, [pushNow]);

  const commit = useCallback(
    (next: SharedState) => {
      dirtyRef.current = true;
      applyLocal(next);
      persistCache();
      schedulePush();
    },
    [applyLocal, persistCache, schedulePush],
  );

  const update = useCallback(
    (fn: (s: SharedState) => SharedState) => commit(fn(stateRef.current)),
    [commit],
  );

  const pull = useCallback(async (): Promise<void> => {
    const room = roomRef.current;
    const generation = roomGenerationRef.current;
    if (!room || pushingRef.current) return;
    try {
      const response = await fetch(
        `/api/room?room=${encodeURIComponent(room)}`,
        { headers: { accept: "application/json" } },
      );
      if (response.status === 503) {
        setSyncStatus("setup-needed");
        setSyncError(
          "Shared sync is not switched on yet. Your changes are saved on this device and will sync once it is.",
        );
        return;
      }
      if (!response.ok) throw new Error(`Sync failed (${response.status})`);
      if (generation !== roomGenerationRef.current) return;
      const remote = normalizeRoomDocument(await response.json());
      setLastSyncedAt(Date.now());
      setSyncError(null);
      if (remote.version <= baseRef.current.version) {
        if (dirtyRef.current) schedulePush();
        else setSyncStatus("synced");
        return;
      }
      if (dirtyRef.current) {
        const merged = mergeSharedStates(
          baseRef.current.state,
          stateRef.current,
          remote.state,
        );
        baseRef.current = remote;
        applyLocal(merged);
        persistCache();
        schedulePush();
      } else {
        baseRef.current = remote;
        applyLocal(remote.state);
        persistCache();
        setSyncStatus("synced");
      }
    } catch {
      setSyncStatus(navigator.onLine ? "error" : "offline");
      setSyncError(
        "Couldn't reach the shared scoreboard. You're seeing the last saved copy from this device.",
      );
    }
  }, [applyLocal, persistCache, schedulePush]);

  const openRoom = useCallback(
    (code: string, options?: { migrateLegacy?: boolean }) => {
      roomGenerationRef.current += 1;
      roomRef.current = code;
      setRoomCode(code);
      setRoomInUrl(code);
      try {
        localStorage.setItem(LAST_ROOM_KEY, code);
        const identity = localStorage.getItem(identityKey(code));
        identityRef.current = identity;
        setIdentityPlayerId(identity);
      } catch {
        identityRef.current = null;
        setIdentityPlayerId(null);
      }

      const cached = readCache(code);
      if (cached) {
        baseRef.current = {
          version: cached.version,
          updatedAt: 0,
          state: cached.baseState,
        };
        dirtyRef.current = cached.pending;
        stateRef.current = cached.state;
        setState(cached.state);
      } else {
        // First open on this device: carry over any pre-sync local game so
        // nothing the user already scored is lost when the room is created.
        let initial = emptySharedState;
        if (options?.migrateLegacy) {
          try {
            const legacy = localStorage.getItem(LEGACY_STATE_KEY);
            if (legacy) initial = normalizeSharedState(JSON.parse(legacy));
          } catch {
            initial = emptySharedState;
          }
        }
        baseRef.current = { version: 0, updatedAt: 0, state: emptySharedState };
        dirtyRef.current =
          initial.players.length > 0 || initial.matches.length > 0;
        stateRef.current = initial;
        setState(initial);
        writeCache(code, {
          version: 0,
          baseState: emptySharedState,
          state: initial,
          pending: dirtyRef.current,
        });
      }
      setLoaded(true);
      setSyncStatus("syncing");
      void (async () => {
        await pull();
        if (dirtyRef.current) void pushNow();
      })();
    },
    [pull, pushNow],
  );

  // Initial room: the link wins; otherwise reopen the last room on this
  // device (home-screen installs start without the query string).
  useEffect(() => {
    const fromUrl = roomFromUrl();
    let last: string | null;
    try {
      last = normalizeRoomCode(localStorage.getItem(LAST_ROOM_KEY));
    } catch {
      last = null;
    }
    const initial = fromUrl ?? (last && isValidRoomCode(last) ? last : null);
    if (initial) openRoom(initial);
    else setLoaded(true);
    // Run once on mount; openRoom is stable enough for first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll for the other person's updates; refresh on focus/online too.
  useEffect(() => {
    if (!roomCode) return;
    const timer = window.setInterval(() => void pull(), POLL_MS);
    const onFocus = () => void pull();
    const onOnline = () => {
      void pull().then(() => {
        if (dirtyRef.current) void pushNow();
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void pull();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [roomCode, pull, pushNow]);

  const store = useMemo<Store>(
    () => ({
      state,
      loaded,
      roomCode,
      syncStatus,
      syncError,
      lastSyncedAt,
      identityPlayerId,
      unlocks,
      clearUnlocks: () => setUnlocks([]),
      createRoom: () => {
        const code = generateRoomCode();
        openRoom(code, { migrateLegacy: true });
        return code;
      },
      joinRoom: (code) => {
        const normalized = normalizeRoomCode(code);
        if (!isValidRoomCode(normalized)) return false;
        openRoom(normalized);
        return true;
      },
      leaveRoom: () => {
        roomGenerationRef.current += 1;
        roomRef.current = null;
        setRoomCode(null);
        setRoomInUrl(null);
        dirtyRef.current = false;
        baseRef.current = {
          version: 0,
          updatedAt: 0,
          state: emptySharedState,
        };
        stateRef.current = emptySharedState;
        setState(emptySharedState);
        identityRef.current = null;
        setIdentityPlayerId(null);
        try {
          localStorage.removeItem(LAST_ROOM_KEY);
        } catch {
          // Nothing to clean up if storage is blocked.
        }
      },
      setIdentity: (playerId) => {
        identityRef.current = playerId;
        setIdentityPlayerId(playerId);
        const room = roomRef.current;
        if (!room) return;
        try {
          if (playerId) localStorage.setItem(identityKey(room), playerId);
          else localStorage.removeItem(identityKey(room));
        } catch {
          // Identity simply won't persist on this device.
        }
      },
      retrySync: () => {
        void pull().then(() => {
          if (dirtyRef.current) void pushNow();
        });
      },
      shareUrl: () => {
        const url = new URL(window.location.href);
        url.pathname = "/";
        if (roomRef.current) url.searchParams.set("room", roomRef.current);
        return url.toString();
      },
      sendMessage: (text, kind = "text") => {
        const playerId = identityRef.current;
        const trimmed = text.trim();
        if (!playerId || !trimmed) return;
        const message: ChatMessage = {
          id: uid(),
          playerId,
          text: trimmed.slice(0, 1000),
          kind,
          at: Date.now(),
        };
        update((s) => ({ ...s, messages: [...s.messages, message] }));
      },
      addPlayer: (name, color) => {
        const player: Player = {
          id: uid(),
          name: name.trim(),
          color,
          createdAt: Date.now(),
        };
        update((s) => ({ ...s, players: [...s.players, player] }));
        return player;
      },
      updatePlayer: (id, patch) =>
        update((s) => ({
          ...s,
          players: s.players.map((p) =>
            p.id === id ? { ...p, ...patch, id: p.id } : p,
          ),
        })),
      removePlayer: (id) => {
        if (identityRef.current === id) {
          identityRef.current = null;
          setIdentityPlayerId(null);
        }
        update((s) => ({
          ...s,
          players: s.players.filter((p) => p.id !== id),
          manualPoints: s.manualPoints.filter((m) => m.playerId !== id),
          matches: s.matches
            .map((m) => ({
              ...m,
              playerIds: m.playerIds.filter((pid) => pid !== id),
              events: m.events.filter((e) => e.playerId !== id),
            }))
            .filter((m) => m.playerIds.length > 0),
          activeMatchId: s.matches
            .find((m) => m.id === s.activeMatchId)
            ?.playerIds.includes(id)
            ? null
            : s.activeMatchId,
        }));
      },
      addActivity: (name) => {
        const activity: Activity = {
          id: `custom-${uid()}`,
          name: name.trim(),
          icon: "sparkle",
          custom: true,
        };
        update((s) => ({
          ...s,
          customActivities: [...s.customActivities, activity],
        }));
        return activity;
      },
      startMatch: (input) => {
        const match: Match = {
          id: uid(),
          activityId: input.activityId,
          playerIds: input.playerIds,
          startedAt: Date.now(),
          endedAt: null,
          location: input.location?.trim() || undefined,
          note: input.note?.trim() || undefined,
          raceTo: input.raceTo,
          events: [],
          createdById: identityRef.current ?? undefined,
        };
        update((s) => ({
          ...s,
          matches: [...s.matches, match],
          activeMatchId: match.id,
        }));
        return match;
      },
      recordWin: (matchId, playerId, note) =>
        update((s) => ({
          ...s,
          matches: s.matches.map((m) =>
            m.id === matchId
              ? {
                  ...m,
                  events: [
                    ...m.events,
                    {
                      id: uid(),
                      playerId,
                      at: Date.now(),
                      note: note?.trim() || undefined,
                      recordedById: identityRef.current ?? undefined,
                    },
                  ],
                }
              : m,
          ),
        })),
      undoWin: (matchId) =>
        update((s) => ({
          ...s,
          matches: s.matches.map((m) =>
            m.id === matchId ? { ...m, events: m.events.slice(0, -1) } : m,
          ),
        })),
      endMatch: (matchId) =>
        update((s) => ({
          ...s,
          matches: s.matches.map((m) =>
            m.id === matchId ? { ...m, endedAt: Date.now() } : m,
          ),
          activeMatchId: s.activeMatchId === matchId ? null : s.activeMatchId,
        })),
      updateMatch: (id, patch) =>
        update((s) => ({
          ...s,
          matches: s.matches.map((m) =>
            m.id === id ? { ...m, ...patch, id: m.id } : m,
          ),
        })),
      deleteMatch: (id) =>
        update((s) => ({
          ...s,
          matches: s.matches.filter((m) => m.id !== id),
          activeMatchId: s.activeMatchId === id ? null : s.activeMatchId,
        })),
      addManualPoints: (input) =>
        update((s) => ({
          ...s,
          manualPoints: [
            ...s.manualPoints,
            {
              ...input,
              id: uid(),
              addedById: identityRef.current ?? undefined,
            },
          ],
        })),
      updateManualPoints: (id, patch) =>
        update((s) => ({
          ...s,
          manualPoints: s.manualPoints.map((m) =>
            m.id === id ? { ...m, ...patch, id: m.id } : m,
          ),
        })),
      deleteManualPoints: (id) =>
        update((s) => ({
          ...s,
          manualPoints: s.manualPoints.filter((m) => m.id !== id),
        })),
      exportData: () =>
        JSON.stringify(
          {
            room: roomRef.current,
            exportedAt: new Date().toISOString(),
            state: stateRef.current,
          },
          null,
          2,
        ),
      deleteAll: () => commit(emptySharedState),
    }),
    [
      state,
      loaded,
      roomCode,
      syncStatus,
      syncError,
      lastSyncedAt,
      identityPlayerId,
      unlocks,
      openRoom,
      pull,
      pushNow,
      update,
      commit,
    ],
  );

  return (
    <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
  );
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
