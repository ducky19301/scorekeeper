import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Cloudflare Pages build config. Scorekeeper has no server functions (all
// data is localStorage), so it builds as a static SPA: the router takes
// over in the browser from the `_shell.html` this build writes, and
// `build:cloudflare` copies the shell to `index.html` only.
//
// NOTE: do NOT add a `_redirects` catch-all or a top-level `404.html`.
// With neither present, Cloudflare Pages' built-in SPA fallback serves
// the shell for deep links like `/history` with a clean 200 (verified on
// Softground/New Day, 2026-12-14). A `404.html` copy makes those routes
// render but return a 404 status, and a `_redirects` catch-all to
// `/_shell.html` loops forever because Pages 308-redirects `.html` URLs
// to their extension-less counterparts.
const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart({ spa: { enabled: true } }),
    viteReact(),
  ],
});

export default config;
