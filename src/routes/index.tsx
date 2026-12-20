import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  Crown,
  Flag,
  MapPin,
  Plus,
  RotateCcw,
  Undo2,
} from "lucide-react";
import {
  activityById,
  allActivities,
  matchScore,
  matchWinner,
  playerById,
  playerStats,
  type Match,
} from "@/lib/score";
import { useStore } from "@/lib/store";
import { AddPlayerDialog } from "@/components/dialogs";
import {
  ActivityIcon,
  Confetti,
  EmptyState,
  Field,
  GhostButton,
  inputClass,
  Modal,
  PlayerAvatar,
  PrimaryButton,
  StreakFlame,
  cx,
  formatDateTime,
} from "@/components/ui";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Play · Scorekeeper" }] }),
  component: PlayPage,
});

function PlayPage() {
  const { state, loaded } = useStore();
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const active = state.matches.find((m) => m.id === state.activeMatchId);
  const summaryMatch = state.matches.find((m) => m.id === summaryId);
  if (!loaded)
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;
  return (
    <>
      {active && !active.endedAt ? (
        <ActiveMatch match={active} onFinish={setSummaryId} />
      ) : (
        <MatchSetup />
      )}
      {summaryMatch && (
        <MatchSummary match={summaryMatch} onClose={() => setSummaryId(null)} />
      )}
    </>
  );
}

function MatchSetup() {
  const { state, startMatch, addActivity } = useStore();
  const [activityId, setActivityId] = useState("pool");
  const [selected, setSelected] = useState<string[]>([]);
  const [raceTo, setRaceTo] = useState("");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [newActivity, setNewActivity] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );

  if (state.players.length === 0) {
    return (
      <>
        <h1 className="mb-2 text-4xl font-bold">Rack 'em up</h1>
        <p className="mb-6 text-ink-soft">
          One shared scoreboard for two favorite opponents. Each win is a point,
          streaks earn bonus points, and the bragging stays loving.
        </p>
        <EmptyState
          title="Add your first players"
          body="Add you and your favorite opponent, then share the link from Settings. Same scoreboard, both phones, no login."
        >
          <div className="mx-auto max-w-xs">
            <PrimaryButton onClick={() => setAddingPlayer(true)}>
              <span className="inline-flex items-center gap-2">
                <Plus className="h-5 w-5" aria-hidden /> Add a player
              </span>
            </PrimaryButton>
          </div>
        </EmptyState>
        {addingPlayer && (
          <AddPlayerDialog
            onClose={() => setAddingPlayer(false)}
            onAdded={(p) => setSelected((s) => [...s, p.id])}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-4xl font-bold">New match, sweetheart</h1>
        <p className="mt-1 text-ink-soft">
          Pick a game and who's playing. Tap a card each time they win a point —
          it updates on both phones.
        </p>
      </div>

      <section aria-label="Activity">
        <h2 className="mb-3 text-xl font-semibold">Activity</h2>
        <div className="flex flex-wrap gap-2">
          {allActivities(state).map((activity) => (
            <button
              key={activity.id}
              type="button"
              aria-pressed={activityId === activity.id}
              onClick={() => setActivityId(activity.id)}
              className={cx(
                "inline-flex min-h-12 items-center gap-2 rounded-full px-4 py-2.5 font-semibold ring-1 transition",
                activityId === activity.id
                  ? "bg-felt text-white ring-felt"
                  : "bg-cream text-ink ring-line hover:bg-gold-soft",
              )}
            >
              <ActivityIcon icon={activity.icon} className="h-5 w-5" />
              {activity.name}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newActivity.trim()) return;
            const activity = addActivity(newActivity);
            setActivityId(activity.id);
            setNewActivity("");
          }}
        >
          <input
            value={newActivity}
            onChange={(e) => setNewActivity(e.target.value)}
            placeholder="Add your own activity…"
            aria-label="New activity name"
            className={inputClass}
            maxLength={40}
          />
          <button
            type="submit"
            disabled={!newActivity.trim()}
            className="min-h-11 shrink-0 rounded-full bg-gold-soft px-4 font-semibold text-gold-deep ring-1 ring-gold/50 disabled:opacity-40"
          >
            Add
          </button>
        </form>
      </section>

      <section aria-label="Players">
        <h2 className="mb-3 text-xl font-semibold">Players</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {state.players.map((player, i) => {
            const on = selected.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(player.id)}
                className={cx(
                  "relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl p-4 ring-2 transition",
                  on
                    ? "bg-felt-soft ring-felt"
                    : "bg-cream ring-line hover:ring-gold/60",
                )}
              >
                {on && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-felt text-white">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                )}
                <PlayerAvatar player={player} index={i} />
                <span className="font-bold leading-tight">{player.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAddingPlayer(true)}
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-gold/70 bg-cream p-4 font-semibold text-gold-deep"
          >
            <Plus className="h-7 w-7" aria-hidden />
            Add player
          </button>
        </div>
        {selected.length === 1 && (
          <p className="mt-2 text-sm font-medium text-gold-deep">
            Pick at least one more player.
          </p>
        )}
      </section>

      <section className="space-y-4 rounded-3xl bg-cream p-5 ring-1 ring-line">
        <Field label="Race to (optional)">
          <input
            inputMode="numeric"
            value={raceTo}
            onChange={(e) => setRaceTo(e.target.value.replace(/[^0-9]/g, ""))}
            placeholder="e.g. 5 — first to 5 points wins the match"
            className={inputClass}
          />
        </Field>
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="min-h-11 text-sm font-semibold text-felt underline-offset-4 hover:underline"
        >
          {showDetails ? "Hide location & note" : "Add location & note"}
        </button>
        {showDetails && (
          <>
            <Field label="Location (optional)">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. The pool hall on 5th"
                className={inputClass}
                maxLength={80}
              />
            </Field>
            <Field label="Match note (optional)">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Friday night rematch, loser makes tea"
                className={inputClass}
                maxLength={120}
              />
            </Field>
          </>
        )}
      </section>

      <PrimaryButton
        disabled={selected.length < 2}
        onClick={() =>
          startMatch({
            activityId,
            playerIds: selected,
            raceTo: raceTo ? Number.parseInt(raceTo, 10) : null,
            location,
            note,
          })
        }
      >
        Start match
      </PrimaryButton>

      {addingPlayer && (
        <AddPlayerDialog
          onClose={() => setAddingPlayer(false)}
          onAdded={(p) => setSelected((s) => [...s, p.id])}
        />
      )}
    </div>
  );
}

function ActiveMatch({
  match,
  onFinish,
}: {
  match: Match;
  onFinish: (matchId: string) => void;
}) {
  const { state, recordWin, undoWin, endMatch } = useStore();
  const [winNote, setWinNote] = useState("");
  const activity = activityById(state, match.activityId);
  const score = matchScore(match);
  const winner = matchWinner(match);

  const finish = () => {
    endMatch(match.id);
    onFinish(match.id);
  };

  const timeline = useMemo(() => {
    const running = new Map<string, number>();
    return match.events.map((event, i) => {
      running.set(event.playerId, (running.get(event.playerId) ?? 0) + 1);
      return { event, n: i + 1, scoreAfter: running.get(event.playerId) };
    });
  }, [match.events]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-felt-deep px-5 py-5 text-white shadow-sm">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-gold">
          {activity && (
            <ActivityIcon icon={activity.icon} className="h-4 w-4" />
          )}
          {activity?.name ?? "Match"}
          {match.raceTo ? ` · race to ${match.raceTo}` : ""}
        </p>
        <h1 className="mt-1 text-3xl font-bold">
          {match.playerIds
            .map((id) => playerById(state, id)?.name ?? "Player")
            .join(" vs ")}
        </h1>
        <p className="mt-1 text-sm text-white/70">
          Started {formatDateTime(match.startedAt)}
          {match.location ? ` · ${match.location}` : ""}
        </p>
        {match.note && (
          <p className="mt-1 text-sm text-white/85">{match.note}</p>
        )}
        {winner && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-gold px-3 py-1 text-sm font-bold text-felt-deep">
            <Crown className="h-4 w-4" aria-hidden />
            {playerById(state, winner)?.name} reached {match.raceTo}! Champion
            energy.
          </p>
        )}
      </div>

      <p className="text-center font-medium text-ink-soft">
        Tap a card when they win a point. Gloating must remain adorable.
      </p>

      <div
        className={cx(
          "grid gap-3",
          match.playerIds.length > 2 ? "grid-cols-2" : "grid-cols-2",
        )}
      >
        {match.playerIds.map((id) => {
          const player = playerById(state, id);
          if (!player) return null;
          const index = state.players.findIndex((p) => p.id === id);
          const pts = score.get(id) ?? 0;
          const stats = playerStats(state, id);
          const matchPoint =
            match.raceTo !== null && pts === match.raceTo - 1 && !winner;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                recordWin(match.id, id, winNote);
                setWinNote("");
              }}
              aria-label={`Award a point to ${player.name}`}
              className={cx(
                "relative flex min-h-44 flex-col items-center justify-center gap-2 rounded-3xl bg-cream p-4 shadow-sm ring-2 transition active:scale-[0.98]",
                matchPoint ? "ring-gold" : "ring-line hover:ring-gold/60",
              )}
            >
              {matchPoint && (
                <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-felt-deep">
                  Match point
                </span>
              )}
              <PlayerAvatar player={player} index={index} size="lg" />
              <span className="text-lg font-bold leading-tight">
                {player.name}
              </span>
              <span
                key={pts}
                className="animate-pop font-display text-5xl font-bold text-felt-deep"
              >
                {pts}
              </span>
              <StreakFlame streak={stats.currentStreak} />
            </button>
          );
        })}
      </div>

      <Field label="Note for the next point (optional)">
        <input
          value={winNote}
          onChange={(e) => setWinNote(e.target.value)}
          placeholder="e.g. won on the 8-ball"
          className={inputClass}
          maxLength={120}
        />
      </Field>

      <div className="flex flex-wrap gap-2">
        <GhostButton onClick={() => undoWin(match.id)}>
          <Undo2 className="h-4 w-4" aria-hidden /> Undo last point
        </GhostButton>
        <button
          type="button"
          onClick={finish}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gold px-5 py-2 font-bold text-felt-deep shadow-sm"
        >
          <Flag className="h-4 w-4" aria-hidden /> End match
        </button>
      </div>

      {timeline.length > 0 && (
        <section aria-label="Point by point">
          <h2 className="mb-3 text-xl font-semibold">Point by point</h2>
          <ol className="space-y-2">
            {[...timeline].reverse().map(({ event, n, scoreAfter }) => {
              const player = playerById(state, event.playerId);
              return (
                <li
                  key={event.id}
                  className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3 ring-1 ring-line"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-felt-soft text-sm font-bold text-felt-deep">
                    {n}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{player?.name}</span>
                    {event.note && (
                      <span className="block truncate text-sm text-ink-soft">
                        {event.note}
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-semibold text-ink-soft">
                    {scoreAfter} pts
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

function MatchSummary({
  match,
  onClose,
}: {
  match: Match;
  onClose: () => void;
}) {
  const { state, startMatch } = useStore();
  const [burst] = useState(1);
  const activity = activityById(state, match.activityId);
  const score = matchScore(match);
  const winner = matchWinner(match);
  return (
    <>
      <Confetti burstKey={burst} />
      <Modal title="Final score" onClose={onClose}>
        <div className="space-y-5 text-center">
          <p className="flex items-center justify-center gap-2 font-semibold text-felt">
            {activity && <ActivityIcon icon={activity.icon} />}
            {activity?.name}
            {match.location && (
              <span className="inline-flex items-center gap-1 text-ink-soft">
                <MapPin className="h-4 w-4" aria-hidden /> {match.location}
              </span>
            )}
          </p>
          <div className="space-y-2">
            {[...match.playerIds]
              .sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))
              .map((id) => {
                const player = playerById(state, id);
                if (!player) return null;
                return (
                  <div
                    key={id}
                    className={cx(
                      "flex items-center justify-between rounded-2xl px-4 py-3 ring-1",
                      winner === id
                        ? "bg-gold-soft ring-gold/60"
                        : "bg-ivory ring-line",
                    )}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      {winner === id && (
                        <Crown className="h-5 w-5 text-gold-deep" aria-hidden />
                      )}
                      {player.name}
                    </span>
                    <span className="font-display text-3xl font-bold">
                      {score.get(id) ?? 0}
                    </span>
                  </div>
                );
              })}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <PrimaryButton
              onClick={() => {
                startMatch({
                  activityId: match.activityId,
                  playerIds: match.playerIds,
                  raceTo: match.raceTo,
                  location: match.location,
                  note: match.note,
                });
                onClose();
              }}
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcw className="h-5 w-5" aria-hidden /> Rematch
              </span>
            </PrimaryButton>
            <Link
              to="/leaderboard"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-cream px-5 font-semibold ring-1 ring-line"
            >
              See leaderboard
            </Link>
          </div>
        </div>
      </Modal>
    </>
  );
}
