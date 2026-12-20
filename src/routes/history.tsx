import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  Crown,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Share2,
  Trash,
} from "lucide-react";
import {
  activityById,
  allActivities,
  matchScore,
  matchWinner,
  playerById,
  shareText,
  uid,
  type ManualPoints,
  type Match,
} from "@/lib/score";
import { useStore } from "@/lib/store";
import { AddPointsDialog } from "@/components/dialogs";
import {
  ActivityIcon,
  EmptyState,
  Field,
  GhostButton,
  inputClass,
  Modal,
  PlayerAvatar,
  PrimaryButton,
  cx,
  formatDate,
  formatDateTime,
} from "@/components/ui";

export const Route = createFileRoute("/history")({
  head: () => ({ meta: [{ title: "History · Scorekeeper" }] }),
  component: HistoryPage,
});

type Entry =
  | { kind: "match"; at: number; match: Match }
  | { kind: "manual"; at: number; manual: ManualPoints };

function HistoryPage() {
  const { state, loaded } = useStore();
  const [activityId, setActivityId] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [editingManual, setEditingManual] = useState<ManualPoints | null>(null);

  if (!loaded)
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;

  const entries: Entry[] = [
    ...state.matches
      .filter((m) => m.events.length > 0 || m.endedAt)
      .filter((m) => !activityId || m.activityId === activityId)
      .map((match) => ({ kind: "match" as const, at: match.startedAt, match })),
    ...state.manualPoints
      .filter((m) => !activityId || m.activityId === activityId)
      .map((manual) => ({ kind: "manual" as const, at: manual.date, manual })),
  ].sort((a, b) => b.at - a.at);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold">History</h1>
        <p className="mt-1 text-ink-soft">
          Every match and added-points entry in the rivalry, newest first. Tap
          one for the full detail.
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

      {entries.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          body="Finished matches and added points will line up here with dates, scores and notes."
        />
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) =>
            entry.kind === "match" ? (
              <MatchEntry
                key={entry.match.id}
                match={entry.match}
                open={openId === entry.match.id}
                onToggle={() =>
                  setOpenId(openId === entry.match.id ? null : entry.match.id)
                }
                onEdit={() => setEditingMatch(entry.match)}
              />
            ) : (
              <ManualEntry
                key={entry.manual.id}
                manual={entry.manual}
                onEdit={() => setEditingManual(entry.manual)}
              />
            ),
          )}
        </ul>
      )}

      {editingMatch && (
        <EditMatchDialog
          match={
            state.matches.find((m) => m.id === editingMatch.id) ?? editingMatch
          }
          onClose={() => setEditingMatch(null)}
        />
      )}
      {editingManual &&
        (() => {
          const player = playerById(state, editingManual.playerId);
          return player ? (
            <AddPointsDialog
              player={player}
              existing={editingManual}
              onClose={() => setEditingManual(null)}
            />
          ) : null;
        })()}
    </div>
  );
}

function MatchEntry({
  match,
  open,
  onToggle,
  onEdit,
}: {
  match: Match;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const { state } = useStore();
  const [copied, setCopied] = useState(false);
  const activity = activityById(state, match.activityId);
  const score = matchScore(match);
  const winner = matchWinner(match);

  const share = async () => {
    const text = shareText(state, match);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Scorekeeper result", text });
        return;
      } catch {
        // fall through to copy
      }
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <li className="overflow-hidden rounded-3xl bg-cream ring-1 ring-line">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-felt-soft text-felt">
          {activity && <ActivityIcon icon={activity.icon} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">
            {activity?.name ?? "Match"}
            {match.raceTo ? (
              <span className="font-semibold text-ink-soft">
                {" "}
                · race to {match.raceTo}
              </span>
            ) : null}
          </span>
          <span className="block truncate text-sm text-ink-soft">
            {match.playerIds
              .map(
                (id) =>
                  `${playerById(state, id)?.name ?? "Player"} ${score.get(id) ?? 0}`,
              )
              .join(" · ")}
          </span>
          <span className="block text-xs font-medium text-ink-soft">
            {formatDateTime(match.startedAt)}
            {match.location ? ` · ${match.location}` : ""}
            {!match.endedAt ? " · in progress" : ""}
          </span>
        </span>
        {winner && (
          <Crown className="h-5 w-5 shrink-0 text-gold-deep" aria-hidden />
        )}
        <ChevronDown
          className={cx(
            "h-5 w-5 shrink-0 text-ink-soft transition",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-line px-5 py-4">
          {match.note && (
            <p className="text-sm italic text-ink-soft">“{match.note}”</p>
          )}
          <div className="space-y-2">
            {[...match.playerIds]
              .sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))
              .map((id) => {
                const player = playerById(state, id);
                if (!player) return null;
                const index = state.players.findIndex((p) => p.id === id);
                return (
                  <div key={id} className="flex items-center gap-3">
                    <PlayerAvatar player={player} index={index} size="sm" />
                    <span className="flex-1 font-semibold">
                      {player.name}
                      {winner === id && (
                        <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-gold-deep">
                          Winner
                        </span>
                      )}
                    </span>
                    <span className="font-display text-2xl font-bold">
                      {score.get(id) ?? 0}
                    </span>
                  </div>
                );
              })}
          </div>

          {match.events.length > 0 && (
            <ol className="space-y-1.5" aria-label="Point by point">
              {match.events.map((event, i) => (
                <li key={event.id} className="flex gap-2 text-sm">
                  <span className="w-6 shrink-0 font-bold text-ink-soft">
                    {i + 1}.
                  </span>
                  <span className="font-semibold">
                    {playerById(state, event.playerId)?.name}
                  </span>
                  {event.note && (
                    <span className="text-ink-soft">— {event.note}</span>
                  )}
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-wrap gap-2">
            <GhostButton onClick={share}>
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Copied
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" aria-hidden /> Share result
                </>
              )}
            </GhostButton>
            <GhostButton onClick={onEdit}>
              <Pencil className="h-4 w-4" aria-hidden /> Edit / correct score
            </GhostButton>
          </div>
        </div>
      )}
    </li>
  );
}

function ManualEntry({
  manual,
  onEdit,
}: {
  manual: ManualPoints;
  onEdit: () => void;
}) {
  const { state } = useStore();
  const player = playerById(state, manual.playerId);
  const activity = activityById(state, manual.activityId);
  if (!player) return null;
  const index = state.players.findIndex((p) => p.id === player.id);
  return (
    <li className="flex items-center gap-3 rounded-3xl bg-gold-soft/50 px-5 py-4 ring-1 ring-gold/40">
      <PlayerAvatar player={player} index={index} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">
          {player.name}{" "}
          <span className="font-semibold text-gold-deep">
            +{manual.points} added points
          </span>
        </span>
        <span className="block truncate text-sm text-ink-soft">
          {activity ? `${activity.name} · ` : ""}
          {formatDate(manual.date)}
          {manual.note ? ` · ${manual.note}` : ""}
        </span>
      </span>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit added points for ${player.name}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream ring-1 ring-line"
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </button>
    </li>
  );
}

function EditMatchDialog({
  match,
  onClose,
}: {
  match: Match;
  onClose: () => void;
}) {
  const { state, updateMatch, deleteMatch } = useStore();
  const [activityId, setActivityId] = useState(match.activityId);
  const [location, setLocation] = useState(match.location ?? "");
  const [note, setNote] = useState(match.note ?? "");
  const [raceTo, setRaceTo] = useState(
    match.raceTo ? String(match.raceTo) : "",
  );
  const score = matchScore(match);

  const adjust = (playerId: string, delta: 1 | -1) => {
    if (delta === 1) {
      updateMatch(match.id, {
        events: [
          ...match.events,
          {
            id: uid(),
            playerId,
            at: (match.events.at(-1)?.at ?? match.startedAt) + 1,
            note: "score correction",
          },
        ],
      });
    } else {
      const idx = [...match.events]
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => e.playerId === playerId)
        .pop()?.i;
      if (idx === undefined) return;
      updateMatch(match.id, {
        events: match.events.filter((_, i) => i !== idx),
      });
    }
  };

  return (
    <Modal title="Edit match" onClose={onClose}>
      <div className="space-y-5">
        <Field label="Activity">
          <select
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            className={inputClass}
          >
            {allActivities(state).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>

        <div>
          <span className="mb-2 block text-sm font-semibold">
            Correct the score
          </span>
          <p className="mb-3 text-sm text-ink-soft">
            Points, streaks, bonuses and awards all recompute from the corrected
            record.
          </p>
          <div className="space-y-2">
            {match.playerIds.map((id) => {
              const player = playerById(state, id);
              if (!player) return null;
              return (
                <div
                  key={id}
                  className="flex items-center gap-3 rounded-2xl bg-ivory px-4 py-2.5 ring-1 ring-line"
                >
                  <span className="flex-1 font-semibold">{player.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove a point from ${player.name}`}
                    onClick={() => adjust(id, -1)}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-cream ring-1 ring-line"
                  >
                    <Minus className="h-4 w-4" aria-hidden />
                  </button>
                  <span className="w-10 text-center font-display text-2xl font-bold">
                    {score.get(id) ?? 0}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add a point to ${player.name}`}
                    onClick={() => adjust(id, 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-felt text-white"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <Field label="Race to (blank for none)">
          <input
            inputMode="numeric"
            value={raceTo}
            onChange={(e) => setRaceTo(e.target.value.replace(/[^0-9]/g, ""))}
            className={inputClass}
          />
        </Field>
        <Field label="Location">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={inputClass}
            maxLength={80}
          />
        </Field>
        <Field label="Note">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputClass}
            maxLength={120}
          />
        </Field>

        <PrimaryButton
          onClick={() => {
            updateMatch(match.id, {
              activityId,
              location: location.trim() || undefined,
              note: note.trim() || undefined,
              raceTo: raceTo ? Number.parseInt(raceTo, 10) : null,
            });
            onClose();
          }}
        >
          Save changes
        </PrimaryButton>
        <div className="flex flex-wrap justify-center gap-2">
          <GhostButton
            onClick={async () => {
              await navigator.clipboard.writeText(shareText(state, match));
            }}
          >
            <Copy className="h-4 w-4" aria-hidden /> Copy result
          </GhostButton>
          <GhostButton
            danger
            onClick={() => {
              if (window.confirm("Delete this match and its points?")) {
                deleteMatch(match.id);
                onClose();
              }
            }}
          >
            <Trash className="h-4 w-4" aria-hidden /> Delete match
          </GhostButton>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-ink-soft">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          Played {formatDateTime(match.startedAt)}
        </p>
      </div>
    </Modal>
  );
}
