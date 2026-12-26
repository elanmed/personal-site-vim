# 20: Cursor click

Blocked by: 06, 18

## What to build

The single left-click gesture: a click on any Cell that is not a link moves the Cursor to its `(line, col)` and sets the desired column to the clicked screen column, with everything else about the pointer inert.

## Acceptance criteria

- [ ] a click on a Cell moves the Cursor to its `(line, col)` and sets the desired column to the clicked screen column (§17)
- [ ] a click on a filler Cell clamps to the Row's last Char (col 0 for an empty Line) (§17)
- [ ] a click on the status row or outside the grid does nothing (§17)
- [ ] a click that arrives mid-scroll settles the scroll first, then applies to the Cell under the pointer (§17)
- [ ] text selection is disabled on the grid; drag, right click (the browser's context menu stays) and middle click have no app behaviour; no hover styling or pointer change; the wheel stays the native scroll (§17)
- [ ] a Playwright spec clicks a text cell, a filler cell and the status row (§19.2)
