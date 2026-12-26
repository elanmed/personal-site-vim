# 10: Live reflow triggers and timing

Blocked by: 10

## What to build

Live reflow in the browser: the probe re-measures and geometry recomputes when the container resizes, the font becomes ready, or DPR changes, all coalesced to one recompute per animation frame and laid out before paint.

## Acceptance criteria

- [ ] the probe re-measures on a container ResizeObserver, `document.fonts.ready` and a DPR-change listener (§10.1)
- [ ] recomputes are rAF-coalesced (leading + trailing), so the grid tracks the window edge during a drag (§10.4)
- [ ] layout runs in `useLayoutEffect` so re-wrapped Rows render before paint (§10.4)
- [ ] a Playwright spec covers a viewport resize (§19.2)
