# Deploying Scorekeeper (shared rooms)

Scorekeeper is a static SPA plus one Pages Function
(`functions/api/room.ts`) backed by Workers KV. The shared document for a
room lives under KV key `room:<code>`; the room code in the link is the
only key — there is no login.

## Exact go-live sequence

Do these in order, ideally in one sitting while Natalie is present to tap
approvals. Steps 2–3 use the Cloudflare connector
(`/opt/hatch/bin/cloudflare execute`); no dashboard step is required if
the connected account has **Workers KV Storage Write** and **Pages Write**
(the API schema lists exactly those permissions for the calls below).

1. **GitHub access.** Natalie adds `ducky19301/scorekeeper` to the Muse
   GitHub App installation (GitHub → Settings → Applications → Muse →
   Configure → Repository access). Verify write access before pushing;
   the previous push attempt got `403 Resource not accessible by
integration`.
2. **Create the KV namespace** (check the list first so retries don't
   create duplicates):

   ```js
   async () => {
     const list = await cloudflare.request({
       method: "GET",
       path: `/accounts/${accountId}/storage/kv/namespaces`,
     });
     const existing = list.result.find((n) => n.title === "scorekeeper-rooms");
     if (existing) return existing;
     const created = await cloudflare.request({
       method: "POST",
       path: `/accounts/${accountId}/storage/kv/namespaces`,
       body: { title: "scorekeeper-rooms" },
     });
     return created.result; // save result.id as KV_ID
   };
   ```

3. **Create the Pages project with the KV binding already attached**, so
   the first deployment can sync. Replace `KV_ID` with the id from step 2:

   ```js
   async () =>
     cloudflare.request({
       method: "POST",
       path: `/accounts/${accountId}/pages/projects`,
       body: {
         name: "scorekeeper",
         production_branch: "main",
         build_config: {
           build_command: "npm run build:cloudflare",
           destination_dir: "dist/client",
           root_dir: "",
         },
         deployment_configs: {
           production: {
             compatibility_date: "2026-12-19",
             kv_namespaces: {
               SCOREKEEPER_KV: { namespace_id: "KV_ID" },
             },
           },
           // Preview intentionally unbound: preview links show
           // "sync setup needed" instead of touching the real rooms.
           preview: { compatibility_date: "2026-12-19" },
         },
         source: {
           type: "github",
           config: {
             owner: "ducky19301",
             repo_name: "scorekeeper",
             production_branch: "main",
             production_deployments_enabled: true,
             preview_deployment_setting: "none",
           },
         },
       },
     });
   ```

   Read `result.subdomain` from the response — never guess the
   `*.pages.dev` address. If project creation rejects the Git source,
   Cloudflare's own GitHub app may not include the new repo yet; that is
   separate from the Muse GitHub App in step 1. Fallback (one screen):
   Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to
   Git → select `ducky19301/scorekeeper`, build command
   `npm run build:cloudflare`, output `dist/client`. Then bind KV via
   project → Settings → Bindings → Add → KV namespace, variable name
   `SCOREKEEPER_KV`, namespace `scorekeeper-rooms`, and redeploy.

4. **Push the app** with the GitHub snapshot procedure (UTF-8 text only;
   exclude `node_modules`, `dist/`, `.tanstack/`, sync metadata). The
   push triggers the production deployment.
5. **Optional repo-carried binding:** put the real namespace id into
   `wrangler.toml` and add `pages_build_output_dir = "dist/client"` in a
   follow-up commit. Do not add that key while the id is still the
   placeholder. The API binding from step 3 works without this.
6. **Verify live before sharing:** deployment success in Cloudflare;
   `GET https://<subdomain>/api/room?room=verify-room-123` returns
   version 0 JSON (not 503); home, `/messages`, and a deep link render at
   phone width; creating a room produces a `?room=` link and a second
   browser/device opening it sees the same board.
7. **Share:** Natalie opens the live link, taps "Create our scoreboard",
   adds both players, then shares the link from Settings ("Share with my
   rival"). Her partner opens it and picks "I'm …" once. No login.

## Notes

- Anyone with the full room link can read and update that room. Treat it
  like a house key: two people only.
- Writes are version-checked (`If-Match`); conflicts return 409 with the
  current document and the client three-way-merges and retries. KV is
  eventually consistent, so a change can take a few seconds to appear on
  the other phone; polling every 4 seconds plus focus/online refresh
  covers it.
- Local dev without the Function still opens from the device cache and
  queues changes; `/api/room` returning 503 shows "sync setup needed"
  instead of losing data.
