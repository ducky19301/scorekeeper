# AGENTS.md

Scorekeeper: shared points/streaks/awards/messages app for two people and
any activity (pool, darts, cards, ...). Same stack and conventions as New
Day (`~/workspace/new-day`): TanStack Start/React 19, Tailwind 4, Vite,
Cloudflare Pages static SPA build (`npm run build:cloudflare` ->
`dist/client`, `index.html` only, no `404.html`, no `_redirects`) plus a
Pages Function (`functions/api/room.ts`) backed by Workers KV binding
`SCOREKEEPER_KV`. See `DEPLOYMENT.md` for go-live.

## Layout

- `src/lib/score.ts` — pure scoring engine. ALL displayed numbers
  (points, streak bonuses, awards, records, head-to-head) are derived
  from players + matches + added points, so history edits recompute
  honestly. Tests in `src/lib/score.test.ts`.
- `src/lib/shared.ts` — shared room state (score state + messages), room
  codes, normalization, and the three-way merge used when a
  version-checked write conflicts. Tests in `src/lib/shared.test.ts`.
- `src/lib/store.tsx` — React context, room sync (poll/focus/online,
  optimistic writes with If-Match, merge-and-retry on 409), offline
  cache per room (`scorekeeper.room.<code>.v1`), no-login identity per
  device (`scorekeeper.identity.<code>.v1`), award unlock detection.
- `functions/api/room.ts` — GET/PUT one shared document per room code in
  KV (`room:<code>`); 409 + current document on version mismatch; 503
  `sync_not_configured` when the KV binding is missing. Tests in
  `functions/api/room.test.ts`.
- Routes: `/` Play (setup + active match), `/messages` Chat,
  `/leaderboard`, `/games`, `/awards`, `/history`, `/settings`.
- Look: light and airy but sophisticated and fun — ivory, emerald felt,
  warm gold, Playfair Display + Figtree, pool-ball avatars, confetti.
  Tone: loving and sweet but competitive; gentle trash talk, never mean.
  Mobile-first; bottom tab bar; safe areas.

## Rules

- Starts empty: no sample players or fake scores, ever.
- Added points count toward totals (and Century Club) but never create
  wins, streaks, or win-based awards.
- Honest copy: anyone with the full room link can see and update the
  room; no login. Never claim scores are device-only.
- Text assets only (SVG icon) so the UTF-8 GitHub snapshot push works.
- Read localStorage in `useEffect`, not during render (SSR shell).
- `wrangler.toml` must not gain `pages_build_output_dir` while its KV id
  is the placeholder (see the comments there and DEPLOYMENT.md).
- Run build, typecheck, lint, format:check, and tests before reporting
  completion. `src/routeTree.gen.ts` is generated; don't edit it.
