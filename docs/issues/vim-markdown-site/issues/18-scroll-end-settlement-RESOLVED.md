# 17: Scroll-end settlement

Blocked by: 06

## What to build

A scroll that ends between Rows snapping to one, with the Cursor taken to the Cell under its screen position; a key pressed mid-scroll settles first, then the motion applies.

## Acceptance criteria

- [x] on `scrollend` (with a ~120 ms idle debounce as a fallback), `topRow = round(scrollTop / cellH)`, and drift from `topRow * cellH` is written back (§11.3)
- [x] settlement moves the Cursor to the Cell now under its screen position — same screen Row, same desired column, clamped to that Row's length — and that screen column becomes the new desired column (§11.3)
- [x] a key pressed mid-scroll settles first, then the motion applies (§11.3)
- [x] a Playwright spec covers scroll-end settlement in Chromium (§19.2)

## Comments

- Scroll listeners on the scroll container (`scrollend`, plus a 120 ms idle timer after `scroll`) both run `settleScroll` in `src/client/Grid.tsx`: `snapScrollOffset` (pure, `src/client/geometry.ts`) derives `topRow = round(scrollTop / cellH)` and the drift write-back, and `settleMdCursor` moves the Cursor to the Cell under its screen position. `topScreenRowRef` holds the settled top Row and is re-synced when the layout changes, after the deferred reflow scroll and after a motion scroll, so a programmatic scroll does not settle the Cursor a second time.
- The key handler settles before resolving the key, so a key pressed mid-scroll applies to the settled Cursor.
- Motion reveal now uses `revealViewport` (pure) and `virtualizer.scrollToOffset(..., { align: "start" })` instead of `scrollToIndex(..., { align: "auto" })`: align auto reads the virtualizer's cached scroll offset, which is stale mid-scroll (the browser has not delivered the scroll event yet), so it could scroll back to the old top Row. Spec §11.4 is amended to match.
- Playwright coverage in `e2e/grid.spec.ts`: wheel snap and the Cursor under its screen position, the desired-column clamp and reset, the 120 ms idle debounce (with `scrollend` blocked from reaching the container), and a key pressed mid-scroll. `e2e/help.spec.ts`'s §16.4 deferral test uses `G` instead of the wheel, since a wheel scroll now moves the Cursor with the view.
