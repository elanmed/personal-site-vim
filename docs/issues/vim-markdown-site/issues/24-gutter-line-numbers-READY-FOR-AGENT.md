# 23: Gutter line numbers

Blocked by: 11, 15

## What to build

The **Gutter**: a column of line numbers beside the text grid, sized in cells from the document's **MdRow** count and painted with the `lineNr` palette variable (§10.6).

## Acceptance criteria

- [ ] `gutterCols = digits(mdRows.length) + 1`, `gutterW = gutterCols * cellW`, `cols = max(1, floor((clientWidth - gutterW) / cellW))` (§10.1, §10.6)
- [ ] the first **ScreenRow** of an **MdRow** shows its 1-based number, right-aligned; its continuation **ScreenRows** are blank; blank **MdRows** still consume a number (§10.6)
- [ ] each virtual **Row** renders its **Gutter** cell beside its **Cells**, scrolling with the rows (§10.6, §11.1)
- [ ] the `lineNr` palette variable (`base03`) is defined in both theme blocks and colours every number (§15.2)
- [ ] the status row spans `cols + gutterCols` from column 0 (§13.1)
- [ ] clicks on the **Gutter** do nothing (§17)
- [ ] node-tier tests cover the `cols` formula and the number-or-blank per **ScreenRow** rule; a Playwright spec covers numbers on screen and blank continuations (§19.2)
