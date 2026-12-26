# 06: Hand-rolled row window replaces @tanstack/react-virtual

Blocked by: 01

## What to build

The grid derives the visible **ScreenRows** itself: a pure range function over row count, cell height, scroll position, viewport height and overscan, plus a hook that subscribes to the scroll container. `@tanstack/react-virtual` is removed. `Grid` stays opted out of the compiler.

## Acceptance criteria

- [ ] a pure function computes the visible **ScreenRow** range from row count, cell height, scroll top, viewport height and overscan
- [ ] node tests pin the range: an empty document, a scroll position inside the document, overscan past both ends, and a zero cell height before measurement
- [ ] the scroll subscription re-renders at most once per animation frame
- [ ] the scrollable height equals the **ScreenRow** count times the cell height
- [ ] a cell-height change under a fixed scroll position keeps the painted rows consistent with the scroll position
- [ ] `@tanstack/react-virtual` is gone from the dependencies, and `VirtualItem` no longer appears in the client
- [ ] the Playwright grid specs — the window, scroll settlement, reflow on resize — pass unchanged
- [ ] `Grid` still carries `"use no memo"`
