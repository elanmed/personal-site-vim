# 08: Reflow on resize, font load and DPR change

Status: ready-for-agent
Blocked by: 06

## What to build

Live reflow: geometry re-measured and recomputed when the container resizes, the font becomes ready or DPR changes; the wrap and row indices rebuilt only when `cols` changes; all coalesced to one recompute per animation frame and laid out before paint, with the Cursor's logical position as the anchor.

## Acceptance criteria

- [ ] the probe re-measures on container ResizeObserver, `document.fonts.ready` and a DPR-change listener (§10.1)
- [ ] `cols`/`rows` come from the container box; the wrap, `totalRows` and row indices recompute only when `cols` changes, a `rows`-only change just resizes the window, and a cell-size-only change updates CSS sizes and pixel heights without re-wrapping (§10.1, §10.3)
- [ ] recomputes are rAF-coalesced (leading + trailing) and laid out in `useLayoutEffect` so re-wrapped Rows render before paint (§10.4)
- [ ] the Cursor keeps its logical `(line, col)`, takes its new screen column as the desired column, and scrolls minimally back into view after the virtualizer count updates (§10.5)
- [ ] Playwright covers a viewport resize and a `deviceScaleFactor` context (§19.2)
