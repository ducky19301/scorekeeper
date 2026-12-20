import { useEffect, useState, type ReactNode } from "react";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router";
import {
  Award,
  Check,
  Clock,
  Gamepad2,
  Heart,
  ListOrdered,
  MessageCircle,
  Play,
  RefreshCw,
  Settings,
  Trophy,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { StoreProvider, useStore } from "@/lib/store";
import { Confetti, PlayerAvatar, cx, inputClass } from "@/components/ui";

import "../styles.css";

const siteName = "Scorekeeper — our points, streaks, awards and sweet talk";
const siteDescription =
  "A shared scoreboard for two favorite opponents: points, streaks, awards and loving trash talk for pool, darts, cards and more. No login — just your link.";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: siteName },
      { name: "description", content: siteDescription },
      { property: "og:title", content: siteName },
      { property: "og:description", content: siteDescription },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#0b4f3a" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Scorekeeper" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700;800&family=Figtree:wght@400;500;600;700;800&display=swap",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
      { rel: "apple-touch-icon", href: "/icon.svg" },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <StoreProvider>{children}</StoreProvider>
        <Scripts />
      </body>
    </html>
  );
}

const NAV = [
  { to: "/", label: "Play", icon: Play },
  { to: "/messages", label: "Chat", icon: MessageCircle },
  { to: "/leaderboard", label: "Board", icon: ListOrdered },
  { to: "/games", label: "Games", icon: Gamepad2 },
  { to: "/awards", label: "Awards", icon: Award },
  { to: "/history", label: "History", icon: Clock },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function UnlockBanner() {
  const { unlocks, clearUnlocks } = useStore();
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (unlocks.length) {
      setBurst((b) => b + 1);
      const t = window.setTimeout(clearUnlocks, 6000);
      return () => window.clearTimeout(t);
    }
  }, [unlocks, clearUnlocks]);
  return (
    <>
      <Confetti burstKey={burst} />
      {unlocks.length > 0 && (
        <div
          role="status"
          className="animate-pop fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[55] mx-auto max-w-md rounded-2xl bg-felt-deep px-5 py-4 text-white shadow-2xl ring-1 ring-gold/60"
        >
          <div className="flex items-start gap-3">
            <Trophy className="mt-0.5 h-6 w-6 shrink-0 text-gold" aria-hidden />
            <div className="min-w-0 flex-1">
              {unlocks.map((u) => (
                <p
                  key={`${u.playerName}-${u.awardName}`}
                  className="font-semibold"
                >
                  {u.playerName} unlocked {u.awardName}! Bragging rights,
                  lovingly earned.
                </p>
              ))}
            </div>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={clearUnlocks}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function SyncPill() {
  const { roomCode, syncStatus, retrySync } = useStore();
  if (!roomCode) return null;
  const label =
    syncStatus === "synced"
      ? "Shared & synced"
      : syncStatus === "syncing" || syncStatus === "loading"
        ? "Syncing…"
        : syncStatus === "offline"
          ? "Offline — saved here"
          : syncStatus === "setup-needed"
            ? "Sync setup needed"
            : "Sync hiccup — tap to retry";
  const Icon =
    syncStatus === "synced"
      ? Check
      : syncStatus === "offline"
        ? WifiOff
        : RefreshCw;
  return (
    <button
      type="button"
      onClick={retrySync}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-white ring-1 ring-white/20"
      aria-label={`${label}. Tap to sync now.`}
    >
      <Icon
        className={cx(
          "h-3.5 w-3.5",
          syncStatus === "syncing" && "animate-spin",
        )}
        aria-hidden
      />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">
        {syncStatus === "synced" ? "Synced" : "Sync"}
      </span>
    </button>
  );
}

function RoomGate() {
  const { createRoom, joinRoom } = useStore();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="mx-auto max-w-md space-y-6 py-6 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gold-soft text-gold-deep ring-1 ring-gold/50">
        <Heart className="h-8 w-8" aria-hidden />
      </div>
      <div>
        <h1 className="text-4xl font-bold">Your shared scoreboard</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">
          One link, two favorite opponents, every point and sweet taunt in sync.
          No login, no password — just share the link with your person.
        </p>
      </div>
      <section className="space-y-3 rounded-3xl bg-cream p-5 text-left ring-1 ring-line">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Users className="h-5 w-5 text-felt" aria-hidden /> Start ours
        </h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          Create a private room link, add both players, then send the link to
          your rival. Anyone with the full link can see and update the board, so
          keep it between you two.
        </p>
        <button
          type="button"
          onClick={createRoom}
          className="min-h-12 w-full rounded-full bg-felt px-5 font-semibold text-white shadow-sm"
        >
          Create our scoreboard
        </button>
      </section>
      <form
        className="space-y-3 rounded-3xl bg-cream p-5 text-left ring-1 ring-line"
        onSubmit={(event) => {
          event.preventDefault();
          if (!joinRoom(code)) {
            setError(
              "That code doesn't look quite right. Check the link and try again.",
            );
          }
        }}
      >
        <h2 className="text-xl font-semibold">Join with a code</h2>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Room code</span>
          <input
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError("");
            }}
            placeholder="xxxx-xxxx-xxxx"
            autoCapitalize="none"
            autoCorrect="off"
            className={inputClass}
          />
        </label>
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
        <button
          type="submit"
          disabled={!code.trim()}
          className="min-h-12 w-full rounded-full bg-gold-soft px-5 font-semibold text-gold-deep ring-1 ring-gold/50 disabled:opacity-40"
        >
          Join our scoreboard
        </button>
      </form>
    </div>
  );
}

function IdentityPrompt() {
  const { state, identityPlayerId, setIdentity } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const identityValid = state.players.some((p) => p.id === identityPlayerId);
  if (dismissed || identityValid || state.players.length === 0) return null;
  return (
    <section
      aria-label="Choose who you are"
      className="mb-5 rounded-3xl bg-felt-soft p-5 ring-1 ring-felt/25"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Who's holding this phone?</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Pick once so messages and points know who sent them. No login — this
            choice stays on this device.
          </p>
        </div>
        <button
          type="button"
          aria-label="Decide later"
          onClick={() => setDismissed(true)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-ink-soft ring-1 ring-line"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {state.players.map((player, index) => (
          <button
            key={player.id}
            type="button"
            onClick={() => setIdentity(player.id)}
            className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-3xl bg-cream p-3 font-bold ring-1 ring-line transition hover:ring-gold/70"
          >
            <PlayerAvatar player={player} index={index} />
            I'm {player.name}
          </button>
        ))}
      </div>
    </section>
  );
}

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { loaded, roomCode } = useStore();
  return (
    <div className="min-h-dvh">
      <UnlockBanner />
      <header className="sticky top-0 z-40 border-b border-gold/30 bg-felt-deep text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <img src="/icon.svg" alt="" className="h-10 w-10 rounded-xl" />
          <div>
            <p className="font-display text-2xl font-bold leading-none">
              Scorekeeper
            </p>
            <p className="mt-0.5 text-xs font-medium text-white/70">
              Points, streaks, awards &amp; sweet talk
            </p>
          </div>
          <div className="ml-auto">
            <SyncPill />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-32 pt-5 sm:px-6">
        {!loaded ? (
          <p className="py-16 text-center text-ink-soft">
            Warming up the rivalry…
          </p>
        ) : roomCode ? (
          <>
            <IdentityPrompt />
            <Outlet />
          </>
        ) : (
          <RoomGate />
        )}
      </main>

      <nav
        aria-label="Scorekeeper"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-cream/95 backdrop-blur"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-7 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active =
              to === "/" ? pathname === "/" : pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-semibold transition",
                  active
                    ? "bg-felt text-white shadow-sm"
                    : "text-ink-soft hover:bg-gold-soft",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-4xl font-bold">Off the table</h1>
      <p className="mt-3 text-ink-soft">That page doesn't exist.</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-12 items-center rounded-full bg-felt px-6 font-semibold text-white"
      >
        Back to Play
      </Link>
    </div>
  );
}
