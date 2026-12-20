# Scorekeeper

A shared scoreboard for two favorite opponents. Keep score of points won
at any activity — pool, darts, cards, cornhole, bowling, ping pong, board
games, or your own. Each win is 1 point; win streaks earn bonus points
(3 straight +1, 5 +2, 10 +5); 12 awards unlock along the way; and the
Chat tab keeps the loving trash talk in one place.

- **Shared by link, no login.** Create a room, share the link, and anyone
  opening it sees and updates the same players, matches, points, awards
  and messages. Each device picks "I'm …" once for message/point
  attribution. Treat the link like a house key — two people only.
- Players with pool-ball avatars, custom activities, race-to matches with
  match-point badges, point-by-point timelines, locations and notes.
- Leaderboard with activity filters, per-game standings and records,
  player profiles with head-to-head rivalry records.
- Add points someone already accumulated, without playing a match.
- Edit or delete history; every total recomputes from the record, on both
  phones.
- Offline-friendly: the last synced copy opens instantly, changes queue
  on the device, and version-checked writes merge instead of clobbering
  when both people update at once.
- Installable PWA: add it to your home screen; it remembers your room.

## Develop

```bash
npm install
npm run dev          # Vite dev server on port 3000
npm test             # engine, merge/conflict, message and API tests
npm run typecheck
npm run lint
npm run build:cloudflare   # static SPA build for Cloudflare Pages
```

Deployment: Cloudflare Pages + Pages Functions + Workers KV. Build
command `npm run build:cloudflare`, output directory `dist/client`, KV
binding `SCOREKEEPER_KV`. See [DEPLOYMENT.md](DEPLOYMENT.md) for the exact
go-live sequence. The build emits `index.html` only (no `404.html`, no
`_redirects`) so Pages' SPA fallback serves deep links with a clean 200.
All assets are text (the icon is an SVG), so the UTF-8-only GitHub
snapshot push can carry the whole app.
