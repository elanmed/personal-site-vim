# 16: Cursor visibility on motion

Blocked by: 06

## What to build

Zero scroll margin: after any motion, the grid scrolls the minimum needed to keep the Cursor's Row visible, so `j` at the bottom Row scrolls by one Row.

## Acceptance criteria

- [ ] any motion scrolls the minimum needed to keep the Cursor's Row visible (§11.4)
- [ ] a Playwright spec covers the Cursor scrolling into view (§19.2)

## Comments

- The keydown handler in `src/client/Grid.tsx` computes the next `MdCursor` through `moveMdCursor`, stores it, and calls `virtualizer.scrollToIndex(screenRow, { align: "auto" })` for the Cursor's new ScreenRow — zero scroll margin, minimum scroll in both directions.
- `mdCursorRef` mirrors the Cursor so the handler can read it without re-subscribing the keydown listener on every motion; the local `setMdCursor` wrapper is the single write point that keeps both in step.
- `virtualizer` (and the `cellH` it estimates with) moved above the keydown effect so the handler can reach it.
- Playwright coverage in `e2e/grid.spec.ts`: `j` at the bottom Row scrolls by exactly one Row, `G`/`gg` reveal with the minimum scroll, `k` at the top Row scrolls back one Row, sideways motions never scroll, and `Ctrl-D`/`Ctrl-U` reveal the Cursor's Row.
