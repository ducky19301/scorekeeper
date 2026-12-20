import { useEffect, useMemo, type ReactNode } from "react";
import {
  Brush,
  CircleDot,
  Crosshair,
  Dices,
  Disc3,
  Flame,
  FlameKindling,
  Gem,
  Medal,
  Shapes,
  Spade,
  Sparkle,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Undo2,
  Users,
  Volleyball,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Player } from "@/lib/score";

export function cx(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  "circle-dot": CircleDot,
  target: Target,
  spade: Spade,
  disc: Disc3,
  pin: Volleyball,
  table: Zap,
  dices: Dices,
  sparkle: Sparkle,
};

export function ActivityIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: string;
  className?: string;
}) {
  const Icon = ACTIVITY_ICONS[icon] ?? Sparkle;
  return <Icon className={className} aria-hidden />;
}

const AWARD_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  flame: Flame,
  "flame-kindling": FlameKindling,
  zap: Zap,
  undo: Undo2,
  gem: Gem,
  swords: Swords,
  shapes: Shapes,
  broom: Brush,
  crosshair: Crosshair,
  medal: Medal,
  users: Users,
};

export function AwardIcon({
  icon,
  className = "h-6 w-6",
}: {
  icon: string;
  className?: string;
}) {
  const Icon = AWARD_ICONS[icon] ?? Trophy;
  return <Icon className={className} aria-hidden />;
}

/** Pool-ball avatar: colored ball, white center, initial or number. */
export function PlayerAvatar({
  player,
  index,
  size = "md",
}: {
  player: Player;
  index?: number;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "lg"
      ? "h-16 w-16 text-xl"
      : size === "sm"
        ? "h-9 w-9 text-xs"
        : "h-12 w-12 text-sm";
  const label =
    index !== undefined
      ? String(index + 1)
      : player.name.slice(0, 1).toUpperCase();
  return (
    <span
      aria-hidden
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center rounded-full shadow-inner ring-1 ring-black/15",
        dims,
      )}
      style={{
        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.55), rgba(255,255,255,0) 42%), ${player.color}`,
      }}
    >
      <span className="flex h-[58%] w-[58%] items-center justify-center rounded-full bg-[#faf7ef] font-bold text-[#0b4f3a] shadow-sm">
        {label}
      </span>
    </span>
  );
}

export function StreakFlame({ streak }: { streak: number }) {
  if (streak < 2) return null;
  const hot = streak >= 5;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold",
        hot ? "bg-orange-100 text-orange-700" : "bg-gold-soft text-gold-deep",
      )}
      title={`${streak} wins in a row`}
    >
      <Flame
        className={cx("h-3.5 w-3.5", hot && "animate-flame")}
        aria-hidden
      />
      {streak}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="animate-pop max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ivory text-ink-soft ring-1 ring-line"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-ink outline-none focus:border-felt focus:ring-2 focus:ring-felt/25";

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="min-h-12 w-full rounded-full bg-felt px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-felt-deep disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  onClick,
  danger,
}: {
  children: ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
        danger
          ? "text-danger ring-danger/40 hover:bg-red-50"
          : "bg-cream text-ink ring-line hover:bg-gold-soft",
      )}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-gold/60 bg-cream px-6 py-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
        <Trophy className="h-7 w-7" aria-hidden />
      </div>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-ink-soft">{body}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

const CONFETTI_COLORS = [
  "#0b4f3a",
  "#c9a227",
  "#d63a2f",
  "#2456c8",
  "#e75480",
  "#f4c542",
];

export function Confetti({ burstKey }: { burstKey: number }) {
  const pieces = useMemo(() => {
    // Deterministic pseudo-random per burst (pure render).
    const rand = (n: number) => {
      const x = Math.sin(burstKey * 127.1 + n * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: rand(i * 5) * 100,
      delay: rand(i * 5 + 1) * 0.35,
      duration: 2.2 + rand(i * 5 + 2) * 1.4,
      size: 6 + rand(i * 5 + 3) * 7,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: rand(i * 5 + 4) > 0.5,
    }));
  }, [burstKey]);
  if (!burstKey) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            background: p.color,
            borderRadius: p.round ? "50%" : "2px",
            animation: `confetti-fall ${p.duration}s ease-in ${p.delay}s both`,
          }}
        />
      ))}
    </div>
  );
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(ts: number): string {
  return `${formatDate(ts)} · ${new Date(ts).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}
