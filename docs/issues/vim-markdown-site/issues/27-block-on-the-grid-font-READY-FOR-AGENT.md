# 27: Block on the grid font

Blocked by: 03, 11

## What to build

No layout jitter while the grid font loads (decision 23): the faces are preloaded and declared `font-display: block` in the shell, and the client waits for both faces before its first layout, so the probe never measures the fallback monospace.

## Acceptance criteria

- [ ] both faces are declared `@font-face` with `font-display: block` in `index.html`, and both are preloaded from the `<head>` (`<link rel="preload" as="font" type="font/ttf" crossorigin>`) (§9, decision 23)
- [ ] `main.tsx` awaits `document.fonts.load` for the 400 and 700 faces before `createRoot(...).render(...)` (§9, decision 23)
- [ ] a failed load falls through to rendering with the `"Comic Mono", monospace` fallback stack instead of never rendering; the error is swallowed via `tryCatchAsync` (§9, decision 23)
- [ ] the first painted grid already has the font's metrics: no rewrap after `document.fonts.ready` (§10.1, decision 23)
- [ ] the `document.fonts.ready` re-measure, container `ResizeObserver` and DPR-change triggers stay (§10.1, decision 07)
- [ ] the "re-measures cellH once the grid font has loaded" Playwright test is replaced by one pinning that the first painted grid's cells already carry the font's `cellW`/`cellH` (§19.2, decision 23)
- [ ] `data-app-ready` still marks the settled first layout for the e2e boot helper (§19.2)
