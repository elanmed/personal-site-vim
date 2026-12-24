# Build artifacts and the client bundle

Type: grilling
Status: resolved

## Question

What does the build script emit, and how is the client bundled?

Decide: the artifacts and their location (`dist/`?) — one page-data JSON per route, a manifest, the HTML shell, CSS, the client script, and copies of the source `.md` if the SEO responses read them from there; the shape of a page artifact (the `Document` alone, or with route/link refs); how Vite builds the client (React + TanStack Redact via `@tanstack/redact/vite`, which feature flags or `nano` preset) and where it emits; whether the markdown parse runs as a Vite plugin or a separate build script; what the server serves statically; and the dev loop (Vite dev server? `node --watch`? rebuild on change?).

## Answer

**Artifacts (`dist/`).** Vite emits `dist/index.html` and `dist/assets/`; the content build writes `dist/pages/` (a `.json` per route mirroring `content/`: `index.json` → `/`, `about.json` → `/about`, `blog/index.json` → `/blog`) and `dist/markdown/` (raw `.md` copies, same mirroring) for the SEO responses and the JS-disabled `/markdown/*` fallback (ticket 14). No manifest — the server walks `dist/`.

**Page artifact shape.** `{ "title", "description", "lines": [...] }` — frontmatter metadata top-level beside the Document's lines (added by ticket 14); each line is an array of `{ ch, group, link? }`; no route wrapper — the route comes from the artifact path.

**Client build.** React + TanStack Redact via `@tanstack/redact/vite` with `preset: "nano"` and `features: { memo: true }` (the virtualizer uses core hooks only; `memo` serves ticket 06's memoised Rows). Emits into `dist/`.

**Parse step and order.** The markdown parse is a separate Node script (`scripts/build.ts`), not a Vite plugin. `npm run build` runs `vite build` first, then the content build writes `dist/pages/` and `dist/markdown/`, so Vite's empty-outDir clean cannot wipe them.

**Serving and delivery.** The server serves `dist/` read-only (`/` → `index.html`, `/assets/*`) and embeds the current route's page JSON in the shell `<head>` as `<script type="application/json" id="page-data">` (with `<` escaped as `\u003c`), which the client parses synchronously at boot; no client fetch of `/pages/*.json`. Whether those files stay publicly reachable is ticket 13's call.

**Dev loop.** No Vite dev server in v1: `vite build --watch`, `node --watch-path=content scripts/build.ts`, and `node --watch src/server.ts` run alongside; manual browser reload.
