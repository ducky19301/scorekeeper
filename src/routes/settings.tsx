import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Check,
  Copy,
  Download,
  Heart,
  LogOut,
  RefreshCw,
  Share2,
  Trash,
} from "lucide-react";
import { playerById } from "@/lib/score";
import { useStore } from "@/lib/store";
import { GhostButton, PlayerAvatar } from "@/components/ui";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings · Scorekeeper" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const {
    state,
    loaded,
    roomCode,
    syncStatus,
    syncError,
    lastSyncedAt,
    identityPlayerId,
    setIdentity,
    retrySync,
    shareUrl,
    leaveRoom,
    exportData,
    deleteAll,
  } = useStore();
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  if (!loaded) {
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;
  }

  const me = identityPlayerId ? playerById(state, identityPlayerId) : null;
  const syncLabel =
    syncStatus === "synced"
      ? "Shared and synced"
      : syncStatus === "syncing" || syncStatus === "loading"
        ? "Syncing your rivalry…"
        : syncStatus === "offline"
          ? "Offline — changes saved on this device"
          : syncStatus === "setup-needed"
            ? "Shared sync setup needed"
            : "Sync needs another try";

  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scorekeeper-shared-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async (text: string, kind: "link" | "code") => {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const shareRoom = async () => {
    const url = shareUrl();
    const text =
      "Our Scorekeeper — points, streaks, awards and loving trash talk. Open this link and pick who you are; no login needed.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Our Scorekeeper", text, url });
        return;
      } catch {
        // Fall through to copy.
      }
    }
    await copy(url, "link");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold">Settings</h1>
        <p className="mt-1 leading-relaxed text-ink-soft">
          This scoreboard is shared by link, with no login. Anyone with the full
          link can see and update the same players, points, awards and messages
          — so send it only to your favorite opponent.
        </p>
      </div>

      <section className="space-y-4 rounded-3xl bg-felt-deep p-5 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Heart className="h-5 w-5 text-gold" aria-hidden /> Our link
            </h2>
            <p className="mt-1 text-sm text-white/75">
              Room code: <strong className="text-white">{roomCode}</strong>
            </p>
            <p className="mt-1 text-sm text-white/75">
              {syncLabel}
              {lastSyncedAt
                ? ` · last synced ${new Date(lastSyncedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={retrySync}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold ring-1 ring-white/20"
          >
            <RefreshCw className="h-4 w-4" aria-hidden /> Sync now
          </button>
        </div>
        {syncError && (
          <p className="rounded-2xl bg-white/10 px-4 py-3 text-sm leading-relaxed text-white/90">
            {syncError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={shareRoom}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-gold px-5 font-bold text-felt-deep"
          >
            <Share2 className="h-4 w-4" aria-hidden /> Share with my rival
          </button>
          <button
            type="button"
            onClick={() => void copy(shareUrl(), "link")}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/10 px-5 font-semibold ring-1 ring-white/20"
          >
            {copied === "link" ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Copy className="h-4 w-4" aria-hidden />
            )}
            {copied === "link" ? "Link copied" : "Copy link"}
          </button>
          {roomCode && (
            <button
              type="button"
              onClick={() => void copy(roomCode, "code")}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/10 px-5 font-semibold ring-1 ring-white/20"
            >
              {copied === "code" ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied === "code" ? "Code copied" : "Copy code"}
            </button>
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-3xl bg-cream p-5 ring-1 ring-line">
        <h2 className="text-xl font-semibold">I'm playing as</h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          {me
            ? `This device sends messages and records points as ${me.name}. Switch anytime — it only changes this phone.`
            : "Pick who is holding this phone so messages and recorded points have the right name on them."}
        </p>
        {state.players.length ? (
          <div className="grid grid-cols-2 gap-3">
            {state.players.map((player, index) => {
              const active = player.id === identityPlayerId;
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setIdentity(player.id)}
                  className={
                    active
                      ? "flex min-h-20 flex-col items-center justify-center gap-2 rounded-3xl bg-felt-soft p-3 font-bold ring-2 ring-felt"
                      : "flex min-h-20 flex-col items-center justify-center gap-2 rounded-3xl bg-ivory p-3 font-bold ring-1 ring-line"
                  }
                >
                  <PlayerAvatar player={player} index={index} />
                  I'm {player.name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">
            Add players on the Play tab, then choose who you are here.
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-3xl bg-cream p-5 ring-1 ring-line">
        <h2 className="text-xl font-semibold">Our shared data</h2>
        <p className="text-sm text-ink-soft">
          {state.players.length} players · {state.matches.length} matches ·{" "}
          {state.manualPoints.length} added-points entries ·{" "}
          {state.messages.length} messages
        </p>
        <div className="flex flex-wrap gap-2">
          <GhostButton onClick={download}>
            <Download className="h-4 w-4" aria-hidden /> Export our data
          </GhostButton>
          <GhostButton
            onClick={() => {
              if (
                window.confirm(
                  "Leave this room on this device? The shared scoreboard stays alive for anyone with the link.",
                )
              ) {
                leaveRoom();
              }
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden /> Leave room here
          </GhostButton>
        </div>
      </section>

      <section className="space-y-3 rounded-3xl bg-cream p-5 ring-1 ring-line">
        <h2 className="text-xl font-semibold">Add to your home screen</h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          Open your shared link first, then on iPhone tap Share in Safari and{" "}
          <strong className="text-ink">Add to Home Screen</strong>. Scorekeeper
          remembers your room on this device and opens like an app.
        </p>
      </section>

      <section className="space-y-3 rounded-3xl bg-cream p-5 ring-1 ring-line">
        <h2 className="text-xl font-semibold">How scoring works</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>Each win is worth 1 point to the player who won it.</li>
          <li>
            Streaks pay bonus points: 3 straight wins +1, 5 straight +2, 10
            straight +5 — once each time a run reaches the mark.
          </li>
          <li>
            Points added by hand count toward totals, but never create wins,
            streaks or win-based awards.
          </li>
          <li>
            Editing or deleting history recomputes everything from the corrected
            record, on both phones.
          </li>
          <li>Bragging is encouraged. Gloating must remain adorable.</li>
        </ul>
      </section>

      <section className="space-y-3 rounded-3xl border border-danger/30 bg-cream p-5">
        <h2 className="text-xl font-semibold">Start over together</h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          Delete every player, match, point and message from the shared room.
          This syncs to anyone with the link and can't be undone.
        </p>
        <GhostButton
          danger
          onClick={() => {
            if (
              window.confirm(
                "Delete the whole shared Scorekeeper room for everyone with the link? This can't be undone.",
              )
            ) {
              deleteAll();
            }
          }}
        >
          <Trash className="h-4 w-4" aria-hidden /> Delete everything
        </GhostButton>
      </section>
    </div>
  );
}
