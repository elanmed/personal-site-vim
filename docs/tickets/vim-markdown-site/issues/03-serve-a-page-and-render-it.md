# 03: Serve a page and render it as a cell grid

Status: ready-for-agent Blocked by: 01

## What to build

The first visible page: the server answers `/` with the HTML shell carrying the page head and `#page-data`, negotiates raw markdown, serves `/markdown/*`, redirects trailing slashes and 404s unknown paths; the client boots from the embedded page data, measures the cell, wraps each Line and paints the grid as spans in a native scroll container with the status row fixed beneath it.

## Acceptance criteria

- [x] head filled per route: title, description, fixed `lang="en"`, viewport, favicon, `<noscript>` refresh to the `/markdown/` URL with a body link, `#page-data` (absent on 404) (§9, §5.2)
- [x] path handling: percent-decode, 308 trailing slash except `/`, exact URLPattern match ignoring query, unknown → 404 shell without page data for browsers and plain `not found` for markdown (§8.1–8.2)
- [x] `Accept: text/markdown` with q > 0 returns the untouched source bytes with `Vary: Accept`; `/markdown/*` serves `text/plain`; cache headers as specified (§8.3–8.4)
- [ ] client measures `cellW`/`cellH` from a probe span, derives `cols`/`rows` from the container box, wraps greedily with no prefix and tail-pads with `text` spaces, and renders an empty Line as one blank Row (§10.1–10.2, §11.1)
- [ ] the status row sits below the scroll container and never scrolls (§11.2)
- [ ] a Playwright spec asserts the grid of a wrapped paragraph and the scroll-container/status-row layout (§19.2)

## Notes

- **Placeholder Lines until 02 lands.** `scripts/build.ts` writes `dist/pages/index.json` in the §5.2 Page shape (`{ title, description, lines }`, Lines hardcoded or read from `content/index.md`) and `dist/markdown/index.md` (raw copy of the source), and `npm run build` runs Vite first then the content build (§7.1). 02 swaps the placeholder Lines for the real parse without moving the shape.
- **Test-facing DOM contract** (what the Playwright spec queries): `data-grid-scroll` on the scroll container, `data-row` (0-based screen Row) and `data-line` (0-based **Line** index) on each Row wrapper, `data-status` on the status Row, `data-app-ready` on `#root`.

## Comments

Server half done: `src/handler.ts` builds the route table (`/assets/`, `/fonts/`, `/favicon.svg`, `/markdown/`, then `buildPageRoutes()`), percent-decodes the pathname, 308s a trailing slash, matches by `URLPattern`, and falls back to `makeNotFoundHandler` (`src/not-found.ts`): the shell minus its fill lines for browsers, `not found` for `Accept: text/markdown`. Page matchers negotiate on `Accept` and serve the raw `dist/markdown` bytes; `/markdown/*` is `text/plain` + `no-cache`, `/assets/*` immutable. Still open: the client half (10.1-10.2, 11.1-11.2) and the Playwright grid spec that pins it.
