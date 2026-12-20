import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { awardsFor } from "@/lib/score";
import { useStore } from "@/lib/store";
import { AwardShelf } from "@/components/dialogs";
import { EmptyState, PlayerAvatar, cx } from "@/components/ui";

export const Route = createFileRoute("/awards")({
  head: () => ({ meta: [{ title: "Awards · Scorekeeper" }] }),
  component: AwardsPage,
});

function AwardsPage() {
  const { state, loaded } = useStore();
  const [playerId, setPlayerId] = useState<string | null>(null);
  if (!loaded)
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;

  const selected =
    state.players.find((p) => p.id === playerId) ?? state.players[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold">Awards</h1>
        <p className="mt-1 text-ink-soft">
          Twelve to chase, sweetheart. Streaks pay bonus points along the way: 3
          straight earns +1, 5 earns +2, 10 earns +5.
        </p>
      </div>

      {!selected ? (
        <EmptyState
          title="No players yet"
          body="Add both players on the Play tab and their award shelves will appear here, ready for loving bragging."
        />
      ) : (
        <>
          <div
            className="flex gap-2 overflow-x-auto pb-1"
            aria-label="Choose player"
          >
            {state.players.map((player, i) => {
              const earned = awardsFor(state, player.id).filter(
                (a) => a.earned,
              ).length;
              const active = selected.id === player.id;
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlayerId(player.id)}
                  className={cx(
                    "flex min-h-14 shrink-0 items-center gap-2.5 rounded-full py-2 pl-2 pr-4 font-semibold ring-1 transition",
                    active
                      ? "bg-felt text-white ring-felt"
                      : "bg-cream ring-line hover:bg-gold-soft",
                  )}
                >
                  <PlayerAvatar player={player} index={i} size="sm" />
                  {player.name}
                  <span
                    className={cx(
                      "rounded-full px-2 py-0.5 text-xs font-bold",
                      active
                        ? "bg-gold text-felt-deep"
                        : "bg-gold-soft text-gold-deep",
                    )}
                  >
                    {earned}/12
                  </span>
                </button>
              );
            })}
          </div>
          <AwardShelf playerId={selected.id} />
        </>
      )}
    </div>
  );
}
