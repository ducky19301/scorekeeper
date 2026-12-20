import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Flame, Heart, HeartHandshake, Send, Trophy } from "lucide-react";
import { playerById } from "@/lib/score";
import { MESSAGE_PRESETS, MESSAGE_REACTIONS } from "@/lib/shared";
import { useStore } from "@/lib/store";
import {
  EmptyState,
  PlayerAvatar,
  cx,
  formatDateTime,
  inputClass,
} from "@/components/ui";

export const Route = createFileRoute("/messages")({
  head: () => ({ meta: [{ title: "Chat · Scorekeeper" }] }),
  component: MessagesPage,
});

const REACTION_ICONS = {
  heart: Heart,
  fire: Flame,
  trophy: Trophy,
  kiss: HeartHandshake,
} as const;

function MessagesPage() {
  const { state, loaded, identityPlayerId, setIdentity, sendMessage } =
    useStore();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const me = identityPlayerId ? playerById(state, identityPlayerId) : null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [state.messages.length]);

  if (!loaded) {
    return <p className="py-16 text-center text-ink-soft">Loading…</p>;
  }

  if (state.players.length === 0) {
    return (
      <EmptyState
        title="Add your players first"
        body="Once you and your favorite opponent are on the board, this is where the loving trash talk lives."
      />
    );
  }

  if (!me) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-4xl font-bold">Sweet talk</h1>
          <p className="mt-1 text-ink-soft">
            Tell us who's holding this phone, then let the gentle bragging
            begin. No login — your pick stays on this device.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {state.players.map((player, index) => (
            <button
              key={player.id}
              type="button"
              onClick={() => setIdentity(player.id)}
              className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl bg-cream p-4 font-bold ring-1 ring-line transition hover:ring-gold/70"
            >
              <PlayerAvatar player={player} index={index} size="lg" />
              I'm {player.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const submit = () => {
    if (!draft.trim()) return;
    sendMessage(draft);
    setDraft("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-4xl font-bold">Sweet talk</h1>
        <p className="mt-1 text-ink-soft">
          Competitive, loving, and just a little bit smug. Messages sync to
          anyone with your link.
        </p>
      </div>

      <section
        aria-label="Messages"
        className="space-y-3 rounded-3xl bg-cream p-4 ring-1 ring-line sm:p-5"
      >
        {state.messages.length === 0 ? (
          <p className="py-8 text-center text-ink-soft">
            No messages yet. Break the ice with a compliment, a challenge, or
            both.
          </p>
        ) : (
          state.messages.map((message) => {
            const sender = playerById(state, message.playerId);
            const mine = message.playerId === me.id;
            const index = state.players.findIndex(
              (p) => p.id === message.playerId,
            );
            return (
              <div
                key={message.id}
                className={cx(
                  "flex items-end gap-2",
                  mine && "flex-row-reverse",
                )}
              >
                {sender ? (
                  <PlayerAvatar player={sender} index={index} size="sm" />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
                    <Heart className="h-4 w-4" aria-hidden />
                  </span>
                )}
                <div
                  className={cx(
                    "max-w-[78%] rounded-3xl px-4 py-3 shadow-sm",
                    mine
                      ? "rounded-br-md bg-felt text-white"
                      : "rounded-bl-md bg-ivory text-ink ring-1 ring-line",
                    message.kind === "reaction" && "px-5 py-2 text-3xl",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words font-medium leading-relaxed">
                    {message.text}
                  </p>
                  <p
                    className={cx(
                      "mt-1 text-[11px] font-medium",
                      mine ? "text-white/70" : "text-ink-soft",
                    )}
                  >
                    {sender?.name ?? "Former player"} ·{" "}
                    {formatDateTime(message.at)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </section>

      <section aria-label="Quick reactions" className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {MESSAGE_REACTIONS.map((reaction) => {
            const Icon = REACTION_ICONS[reaction.id];
            return (
              <button
                key={reaction.id}
                type="button"
                aria-label={`Send ${reaction.label}`}
                onClick={() => sendMessage(reaction.text, "reaction")}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-cream px-4 font-semibold text-ink ring-1 ring-line transition hover:bg-gold-soft"
              >
                <Icon className="h-5 w-5 text-gold-deep" aria-hidden />
                {reaction.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {MESSAGE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => sendMessage(preset, "preset")}
              className="min-h-11 rounded-full bg-felt-soft px-4 py-2 text-left text-sm font-semibold text-felt-deep ring-1 ring-felt/20 transition hover:bg-gold-soft"
            >
              {preset}
            </button>
          ))}
        </div>
      </section>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor="message-draft">
          Message as {me.name}
        </label>
        <input
          id="message-draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`Message as ${me.name}…`}
          maxLength={1000}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-felt px-5 font-semibold text-white shadow-sm disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden /> Send
        </button>
      </form>
    </div>
  );
}
