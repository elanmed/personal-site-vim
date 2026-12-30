# Reflow on resize

Type: grilling Blocked by: 05, 06

## Question

When the viewport width changes, what is recomputed and what is preserved?

Decide: what a resize recomputes (cols and rows, cell geometry, every line's wrap); what survives it (cursor's logical `(line, col)` and desired column; scroll position — pinned by the cursor's row, by a row fraction, or by the top logical line?); whether the cursor's row stays visible and where; debounce/throttle during a drag; whether a font/cell-size change (zoom, DPR change) invalidates measured `cellW`/`cellH`; and that the re-wrapped rows re-render before paint.

## Answer

**Geometry measurement.** A hidden probe span in the grid's monospace font is measured once with `getBoundingClientRect()` for `cellW`/`cellH`. It is re-measured — and geometry recomputed — on three triggers: a `ResizeObserver` on the grid container, `document.fonts.ready`, and a DPR-change listener. Sizes come from the container's own box, never the viewport: `cols = floor(clientWidth / cellW)` (scrollbar excluded) and `rows = floor((containerHeight - cellH) / cellH)` — the status Row holds its own fixed `cellH`, the rest is the scroll body.

**What recomputes.** `cols` and `rows` always. The wrap of every Line (and with it `totalRows` and all Row indices) **only when `cols` changed**. A `rows`-only change resizes the window and re-applies the visibility rule. A `cellW`/`cellH` change with `cols` unchanged updates the CSS cell size and the pixel heights (`rows * cellH`, `totalRows * cellH`) without re-wrapping.

**Timing.** Live reflow: every trigger re-measures and recomputes directly — the ResizeObserver already fires at most once per frame — so the grid tracks the window edge during a drag. The layout state lives in an external store read through `useSyncExternalStore`: the first measure runs in `useLayoutEffect` and publishes render synchronously, so re-wrapped Rows render before paint.

**Anchor.** The **Cursor** keeps its logical `(line, col)`; its desired column becomes its new screen column; then scroll the minimum to keep the Cursor's new Row visible (`scrollToIndex(cursorRow, { align: 'auto' })`). When `cols` changed, the virtualizer's `count` is updated before that scroll. Nothing else about the scroll position is preserved.

