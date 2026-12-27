# 20: Cursor click

Blocked by: 06, 18

## What to build

The single left-click gesture: a click on any Cell that is not a link moves the Cursor to its `(line, col)` and sets the desired column to the clicked screen column, with everything else about the pointer inert.

## Acceptance criteria

- [x] a click on a Cell moves the Cursor to its `(line, col)` and sets the desired column to the clicked screen column (§17)
- [x] a click on a filler Cell clamps to the Row's last Char (col 0 for an empty Line) (§17)
- [x] a click on the status row or outside the grid does nothing (§17)
- [x] a click that arrives mid-scroll settles the scroll first, then applies to the Cell under the pointer (§17)
- [x] text selection is disabled on the grid; drag, right click (the browser's context menu stays) and middle click have no app behaviour; the wheel stays the native scroll (§17)
- [x] a Playwright spec clicks a text cell, a filler cell and the status row (§19.2)

## Comments

- `[data-grid-scroll]` owns `onMouseDown`/`onClick`: the down position gives a drag threshold, and a click settles the scroll (`settleScroll`), clears the pending key sequence, then resolves the Cell from the event point and the settled `scrollTop`.
- `screenCursorAtPoint` in `src/client/cursor.ts` maps a viewport-relative `Point` (shared type in `geometry.ts`) through the scroll offset and geometry to a `ScreenCursor`; the handler resolves it with `toMdCursor`, which keeps the clicked screen column as the desired column while clamping the logical Cell. A click on a filler Cell skips the link check, so filler on a Link run still clamps to the last Char.
- `userSelect: "none"` sits on the grid root. Clicks on link Cells are left inert for ticket 22 (link click).
- Node-tier coverage in `src/client/cursor.test.ts` (`#toMdCursor`, `#screenCursorAtPoint`); Playwright coverage in `e2e/grid.spec.ts` for text and filler Cells, desired column, link Cells, filler on a link Row, status/outside inertness, mid-scroll settlement, pending clearing, and drag/right/middle inertness.
