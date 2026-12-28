# 27: Block on the grid font

Blocked by: 03, 11

## What to build

No layout jitter while the grid font loads (decision 23): the faces are preloaded and declared `font-display: block` in the shell, and the client waits for both faces before its first layout, so the probe never measures the fallback monospace.

## Acceptance criteria

- [x] both faces are declared `@font-face` with `font-display: block` in `index.html`, and both are preloaded from the `<head>` (`<link rel="preload" as="font" type="font/ttf" crossorigin>`) (§9, decision 23)
- [x] `main.tsx` awaits `document.fonts.load` for the 400 and 700 faces before `createRoot(...).render(...)` (§9, decision 23)
- [x] a failed load falls through to rendering with the `"Comic Mono", monospace` fallback stack instead of never rendering; the error is swallowed via `tryCatchAsync` (§9, decision 23)
- [x] the first painted grid already has the font's metrics: no rewrap after `document.fonts.ready` (§10.1, decision 23)
- [x] the `document.fonts.ready` re-measure, container `ResizeObserver` and DPR-change triggers stay (§10.1, decision 07)
- [x] the "re-measures cellH once the grid font has loaded" Playwright test is replaced by one pinning that the first painted grid's cells already carry the font's `cellW`/`cellH` (§19.2, decision 23)
- [x] `data-app-ready` still marks the settled first layout for the e2e boot helper (§19.2)

## Comments

- `index.html` declares both faces `font-display: block` and preloads them with `<link rel="preload" as="font" type="font/ttf" crossorigin>`; `main.tsx` awaits `tryCatchAsync(Promise.all(GRID_FONT_FACES.map((face) => document.fonts.load(face))))` before `createRoot(...).render(...)`, so a rejected load renders with the `"Comic Mono", monospace` stack instead of never rendering.
- The `document.fonts.ready` re-measure, the container `ResizeObserver` and the DPR watch are untouched, as is `data-app-ready`.
- The old "re-measures cellH once the grid font has loaded" spec is replaced by one that snapshots the first cell's box when `data-app-ready` lands and compares it to a freshly probed `"Comic Mono"` measurement after `document.fonts.ready`. The test strips the font preloads from the served shell via `page.route`, so the gate — not the preload — is what makes the font available; without the gate the first snapshot carries fallback metrics and the test fails.
- A second spec aborts `**/fonts/*.ttf` and pins that the grid still boots and carries the fallback stack's metrics.
- `e2e/smoke.spec.ts` pins the head declarations: both preload links (`as="font"`, `type="font/ttf"`, `crossorigin`) and both `@font-face` rules reporting `font-display: block`.
