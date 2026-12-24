# 11: Mouse interaction

Status: ready-for-agent
Blocked by: 07

## What to build

The single left-click gesture: on a cell where `gf` resolves it follows the link through the same handler; anywhere else it moves the Cursor and sets the desired column.

## Acceptance criteria

- [ ] a click on a link cell follows the link with the same resolution rule and handler as `gf` (§17)
- [ ] a click on any other cell moves the Cursor to its `(line, col)` and sets the desired column to the clicked screen column; a filler cell clamps to the Row's last Char (col 0 for an empty Line) (§17)
- [ ] a click on the status row or outside the grid does nothing; a click clears a pending `<Space>` leader state; a click mid-scroll settles the scroll first (§17)
- [ ] text selection is disabled on the grid; drag, right click, middle click and hover have no app behaviour; the wheel stays the native scroll (§17)
- [ ] a Playwright spec clicks a link cell, a text cell, a filler cell and the status row (§19.2)
