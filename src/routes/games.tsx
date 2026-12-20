import { createFileRoute } from "@tanstack/react-router";
import { Flame, Trophy } from "lucide-react";
import { activityRecords, playerById } from "@/lib/score";
import { useStore } from "@/lib/store";
import { ActivityIcon, EmptyState, PlayerAvatar } from "@/components/ui";

export const Route = createFileRoute("/games")({
  head: () => ({ meta: [{ title: "Games · Scorekeeper" }] }),
  component: GamesPage,
});

function GamesPage() {
  const { state, loaded } = useStore();
  if (!loaded)
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;
  const records = activityRecords(state);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold">Games</h1>
        <p className="mt-1 text-ink-soft">
          Standings and records for every game in the rivalry.
        </p>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="No games on the books yet"
          body="Play a match or add some points, and each activity gets its own standings, records and bragging rights here."
        />
      ) : (
        records.map((record) => (
          <section
            key={record.activity.id}
            className="overflow-hidden rounded-3xl bg-cream ring-1 ring-line"
          >
            <header className="flex items-center gap-3 bg-felt px-5 py-4 text-white">
              <ActivityIcon
                icon={record.activity.icon}
                className="h-6 w-6 text-gold"
              />
              <h2 className="flex-1 text-2xl font-semibold">
                {record.activity.name}
              </h2>
              <span className="text-sm font-medium text-white/75">
                {record.matchesPlayed}{" "}
                {record.matchesPlayed === 1 ? "match" : "matches"}
              </span>
            </header>

            <ol className="divide-y divide-line">
              {record.standings.map((stats, i) => {
                const player = playerById(state, stats.playerId);
                if (!player) return null;
                const index = state.players.findIndex(
                  (p) => p.id === player.id,
                );
                return (
                  <li
                    key={player.id}
                    className="flex items-center gap-3 px-5 py-3"
                  >
                    <span className="w-6 text-center font-display text-xl font-bold text-ink-soft">
                      {i + 1}
                    </span>
                    <PlayerAvatar player={player} index={index} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">
                        {player.name}
                      </span>
                      <span className="block text-sm text-ink-soft">
                        {stats.wins} wins · {stats.winPct}% · best streak{" "}
                        {stats.bestStreak}
                      </span>
                    </span>
                    <span className="font-display text-2xl font-bold text-felt-deep">
                      {stats.totalPoints}
                    </span>
                  </li>
                );
              })}
            </ol>

            <footer className="flex flex-wrap gap-x-5 gap-y-1 bg-gold-soft/60 px-5 py-3 text-sm font-medium text-ink">
              {record.mostWins && record.mostWins.wins > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-4 w-4 text-gold-deep" aria-hidden />
                  Most wins: {
                    playerById(state, record.mostWins.playerId)?.name
                  }{" "}
                  ({record.mostWins.wins})
                </span>
              )}
              {record.bestStreak && record.bestStreak.bestStreak > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-orange-600" aria-hidden />
                  Best streak:{" "}
                  {playerById(state, record.bestStreak.playerId)?.name} (
                  {record.bestStreak.bestStreak})
                </span>
              )}
            </footer>
          </section>
        ))
      )}
    </div>
  );
}
