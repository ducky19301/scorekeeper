import { useState } from "react";
import { Crown, Pencil, Plus, Trash } from "lucide-react";
import {
  activityById,
  allActivities,
  awardsFor,
  bestActivity,
  headToHead,
  playerById,
  playerStats,
  PLAYER_COLORS,
  type ManualPoints,
  type Player,
} from "@/lib/score";
import { useStore } from "@/lib/store";
import {
  ActivityIcon,
  AwardIcon,
  Field,
  GhostButton,
  inputClass,
  Modal,
  PlayerAvatar,
  PrimaryButton,
  StreakFlame,
  cx,
  formatDate,
} from "./ui";

export function AddPlayerDialog({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded?: (player: Player) => void;
}) {
  const { state, addPlayer } = useStore();
  const [name, setName] = useState("");
  const [color, setColor] = useState(
    PLAYER_COLORS[state.players.length % PLAYER_COLORS.length],
  );
  const submit = () => {
    if (!name.trim()) return;
    const player = addPlayer(name, color);
    onAdded?.(player);
    onClose();
  };
  return (
    <Modal title="Add a player" onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Name">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sam"
            className={inputClass}
            maxLength={40}
          />
        </Field>
        <div>
          <span className="mb-2 block text-sm font-semibold">Ball color</span>
          <div className="flex flex-wrap gap-2.5">
            {PLAYER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Choose color ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cx(
                  "h-11 w-11 rounded-full ring-2 ring-offset-2 ring-offset-cream transition",
                  color === c ? "ring-gold" : "ring-transparent",
                )}
                style={{
                  background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.55), rgba(255,255,255,0) 42%), ${c}`,
                }}
              />
            ))}
          </div>
        </div>
        <PrimaryButton type="submit" disabled={!name.trim()}>
          Add player
        </PrimaryButton>
      </form>
    </Modal>
  );
}

export function AddPointsDialog({
  player,
  existing,
  onClose,
}: {
  player: Player;
  existing?: ManualPoints;
  onClose: () => void;
}) {
  const { state, addManualPoints, updateManualPoints, deleteManualPoints } =
    useStore();
  const [points, setPoints] = useState(existing ? String(existing.points) : "");
  const [activityId, setActivityId] = useState<string>(
    existing?.activityId ?? "",
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const [date, setDate] = useState(() =>
    new Date(existing?.date ?? Date.now()).toISOString().slice(0, 10),
  );
  const amount = Number.parseInt(points, 10);
  const valid = Number.isFinite(amount) && amount !== 0;
  const submit = () => {
    if (!valid) return;
    const input = {
      playerId: player.id,
      points: amount,
      activityId: activityId || null,
      note: note.trim() || undefined,
      date: new Date(`${date}T12:00:00`).getTime(),
    };
    if (existing) updateManualPoints(existing.id, input);
    else addManualPoints(input);
    onClose();
  };
  return (
    <Modal
      title={existing ? "Edit added points" : `Add points for ${player.name}`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="text-sm text-ink-soft">
          For points {player.name} already accumulated elsewhere. They count
          toward totals, and show in history as added points — they don't create
          wins or streaks.
        </p>
        <Field label="Points">
          <input
            autoFocus
            inputMode="numeric"
            value={points}
            onChange={(e) => setPoints(e.target.value.replace(/[^0-9-]/g, ""))}
            placeholder="e.g. 12"
            className={inputClass}
          />
        </Field>
        <Field label="Activity (optional)">
          <select
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            className={inputClass}
          >
            <option value="">Any / not specified</option>
            {allActivities(state).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Note (optional)">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. points from last summer"
            className={inputClass}
            maxLength={120}
          />
        </Field>
        <PrimaryButton type="submit" disabled={!valid}>
          {existing ? "Save changes" : "Add points"}
        </PrimaryButton>
        {existing && (
          <div className="text-center">
            <GhostButton
              danger
              onClick={() => {
                deleteManualPoints(existing.id);
                onClose();
              }}
            >
              <Trash className="h-4 w-4" aria-hidden /> Remove these points
            </GhostButton>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function AwardShelf({ playerId }: { playerId: string }) {
  const { state } = useStore();
  const awards = awardsFor(state, playerId);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {awards.map((award) => (
        <div
          key={award.id}
          className={cx(
            "rounded-2xl p-3 ring-1",
            award.earned
              ? "bg-gold-soft ring-gold/50"
              : "bg-ivory ring-line opacity-75",
          )}
        >
          <div
            className={cx(
              "mb-2 flex h-10 w-10 items-center justify-center rounded-full",
              award.earned
                ? "bg-gold text-white"
                : "bg-white text-ink-soft ring-1 ring-line",
            )}
          >
            <AwardIcon icon={award.icon} className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold leading-tight">{award.name}</p>
          <p className="mt-0.5 text-xs leading-snug text-ink-soft">
            {award.description}
          </p>
          <p
            className={cx(
              "mt-1.5 text-xs font-semibold",
              award.earned ? "text-gold-deep" : "text-ink-soft",
            )}
          >
            {award.earned ? "Unlocked" : `${award.progress} / ${award.goal}`}
          </p>
        </div>
      ))}
    </div>
  );
}

export function PlayerProfileDialog({
  player,
  index,
  onClose,
}: {
  player: Player;
  index: number;
  onClose: () => void;
}) {
  const { state, updatePlayer, removePlayer } = useStore();
  const [addingPoints, setAddingPoints] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(player.name);
  const [color, setColor] = useState(player.color);
  const stats = playerStats(state, player.id);
  const best = bestActivity(state, player.id);
  const rivals = headToHead(state, player.id);
  const recent = [...state.matches]
    .filter(
      (m) =>
        m.playerIds.includes(player.id) && (m.events.length > 0 || m.endedAt),
    )
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 5);

  if (addingPoints) {
    return (
      <AddPointsDialog player={player} onClose={() => setAddingPoints(false)} />
    );
  }

  return (
    <Modal title={player.name} onClose={onClose}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <PlayerAvatar player={player} index={index} size="lg" />
          <div>
            <p className="flex items-center gap-2 text-3xl font-bold">
              {stats.totalPoints}
              <span className="text-base font-semibold text-ink-soft">
                points
              </span>
              <StreakFlame streak={stats.currentStreak} />
            </p>
            <p className="text-sm text-ink-soft">
              {stats.basePoints} from wins · {stats.bonusPoints} streak bonus ·{" "}
              {stats.manualPoints} added
            </p>
            {best && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-felt">
                <Crown className="h-4 w-4 text-gold-deep" aria-hidden />
                Best at {best.activity.name} ({best.stats.wins} wins)
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ["Wins", stats.wins],
            ["Win %", `${stats.winPct}%`],
            ["Best streak", stats.bestStreak],
            ["Matches", stats.matchesPlayed],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-felt-soft px-2 py-3">
              <p className="text-xl font-bold text-felt-deep">{value}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                {label}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <GhostButton onClick={() => setAddingPoints(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Add points
          </GhostButton>
          <GhostButton onClick={() => setEditing((v) => !v)}>
            <Pencil className="h-4 w-4" aria-hidden /> Edit player
          </GhostButton>
        </div>

        {editing && (
          <div className="space-y-4 rounded-2xl bg-ivory p-4 ring-1 ring-line">
            <Field label="Name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                maxLength={40}
              />
            </Field>
            <div className="flex flex-wrap gap-2.5">
              {PLAYER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Choose color ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cx(
                    "h-11 w-11 rounded-full ring-2 ring-offset-2 ring-offset-ivory",
                    color === c ? "ring-gold" : "ring-transparent",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <GhostButton
                onClick={() => {
                  if (name.trim())
                    updatePlayer(player.id, { name: name.trim(), color });
                  setEditing(false);
                }}
              >
                Save
              </GhostButton>
              <GhostButton
                danger
                onClick={() => {
                  if (
                    window.confirm(
                      `Remove ${player.name}? Their points and match history go too.`,
                    )
                  ) {
                    removePlayer(player.id);
                    onClose();
                  }
                }}
              >
                <Trash className="h-4 w-4" aria-hidden /> Remove player
              </GhostButton>
            </div>
          </div>
        )}

        <section>
          <h3 className="mb-3 text-xl font-semibold">Awards</h3>
          <AwardShelf playerId={player.id} />
        </section>

        {rivals.length > 0 && (
          <section>
            <h3 className="mb-3 text-xl font-semibold">Our rivalry</h3>
            <ul className="divide-y divide-line rounded-2xl ring-1 ring-line">
              {rivals.map((row) => {
                const opponent = playerById(state, row.opponentId);
                if (!opponent) return null;
                return (
                  <li
                    key={row.opponentId}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <span className="font-semibold">vs {opponent.name}</span>
                    <span className="text-sm text-ink-soft">
                      points {row.pointsFor}–{row.pointsAgainst} · matches{" "}
                      {row.matchWins}–{row.matchLosses}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {recent.length > 0 && (
          <section>
            <h3 className="mb-3 text-xl font-semibold">Recent matches</h3>
            <ul className="space-y-2">
              {recent.map((match) => {
                const activity = activityById(state, match.activityId);
                const mine = match.events.filter(
                  (e) => e.playerId === player.id,
                ).length;
                return (
                  <li
                    key={match.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-ivory px-4 py-3 ring-1 ring-line"
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      {activity && (
                        <ActivityIcon
                          icon={activity.icon}
                          className="h-4 w-4 text-felt"
                        />
                      )}
                      {activity?.name ?? "Match"}
                    </span>
                    <span className="text-sm text-ink-soft">
                      {mine} pts · {formatDate(match.startedAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
