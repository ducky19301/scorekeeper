import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Crown, Plus } from "lucide-react";
import { allActivities, leaderboard, playerById } from "@/lib/score";
import { useStore } from "@/lib/store";
import {
  AddPlayerDialog,
  AddPointsDialog,
  PlayerProfileDialog,
} from "@/components/dialogs";
import {
  ActivityIcon,
  EmptyState,
  PlayerAvatar,
  PrimaryButton,
  StreakFlame,
  cx,
} from "@/components/ui";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard · Scorekeeper" }] }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const { state, loaded } = useStore();
  const [activityId, setActivityId] = useState<string>("");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [pointsForId, setPointsForId] = useState<string | null>(null);
  const [addingPlayer, setAddingPlayer] = useState(false);

  if (!loaded)
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;

  const board = leaderboard(state, activityId || undefined);
  const profile = profileId ? playerById(state, profileId) : null;
  const pointsFor = pointsForId ? playerById(state, pointsForId) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold">Our leaderboard</h1>
        <p className="mt-1 text-ink-soft">
          Total points include streak bonuses and added points. Tap a player for
          their profile; tap + to add points they already accumulated.
        </p>
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-1"
        aria-label="Filter by activity"
      >
        <button
          type="button"
          aria-pressed={!activityId}
          onClick={() => setActivityId("")}
          className={cx(
            "min-h-11 shrink-0 rounded-full px-4 font-semibold ring-1 transition",
            !activityId
              ? "bg-felt text-white ring-felt"
              : "bg-cream ring-line hover:bg-gold-soft",
          )}
        >
          All games
        </button>
        {allActivities(state).map((activity) => (
          <button
            key={activity.id}
            type="button"
            aria-pressed={activityId === activity.id}
            onClick={() => setActivityId(activity.id)}
            className={cx(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold ring-1 transition",
              activityId === activity.id
                ? "bg-felt text-white ring-felt"
                : "bg-cream ring-line hover:bg-gold-soft",
            )}
          >
            <ActivityIcon icon={activity.icon} className="h-4 w-4" />
            {activity.name}
          </button>
        ))}
      </div>

      {state.players.length === 0 ? (
        <EmptyState
          title="No players yet"
          body="Add both players and the loving rivalry will take its places here as points come in."
        >
          <div className="mx-auto max-w-xs">
            <PrimaryButton onClick={() => setAddingPlayer(true)}>
              Add a player
            </PrimaryButton>
          </div>
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {board.map((stats, rank) => {
            const player = playerById(state, stats.playerId);
            if (!player) return null;
            const index = state.players.findIndex((p) => p.id === player.id);
            return (
              <li
                key={player.id}
                className={cx(
                  "flex items-center gap-3 rounded-3xl p-4 ring-1",
                  rank === 0 && stats.totalPoints > 0
                    ? "bg-gold-soft ring-gold/60"
                    : "bg-cream ring-line",
                )}
              >
                <span className="w-7 shrink-0 text-center font-display text-2xl font-bold text-ink-soft">
                  {rank + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setProfileId(player.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  aria-label={`Open ${player.name}'s profile`}
                >
                  <PlayerAvatar player={player} index={index} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-bold">
                      <span className="truncate">{player.name}</span>
                      {rank === 0 && stats.totalPoints > 0 && (
                        <Crown
                          className="h-4 w-4 shrink-0 text-gold-deep"
                          aria-hidden
                        />
                      )}
                      <StreakFlame streak={stats.currentStreak} />
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {stats.wins} wins · {stats.winPct}% · {stats.bonusPoints}{" "}
                      bonus
                      {stats.manualPoints > 0
                        ? ` · ${stats.manualPoints} added`
                        : ""}
                      {!activityId && stats.awardsEarned > 0
                        ? ` · ${stats.awardsEarned} awards`
                        : ""}
                    </span>
                  </span>
                </button>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-3xl font-bold text-felt-deep">
                    {stats.totalPoints}
                  </span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                    points
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setPointsForId(player.id)}
                  aria-label={`Add points for ${player.name}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-felt text-white shadow-sm"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {state.players.length > 0 && (
        <button
          type="button"
          onClick={() => setAddingPlayer(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cream px-4 font-semibold ring-1 ring-line"
        >
          <Plus className="h-4 w-4" aria-hidden /> Add player
        </button>
      )}

      {profile && (
        <PlayerProfileDialog
          player={profile}
          index={state.players.findIndex((p) => p.id === profile.id)}
          onClose={() => setProfileId(null)}
        />
      )}
      {pointsFor && (
        <AddPointsDialog
          player={pointsFor}
          onClose={() => setPointsForId(null)}
        />
      )}
      {addingPlayer && (
        <AddPlayerDialog onClose={() => setAddingPlayer(false)} />
      )}
    </div>
  );
}
