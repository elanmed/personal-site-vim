# Gutter outside the grid

Type: grilling

## Question

Where does the column of line numbers live in the model — as leading **ScreenCells** in every **ScreenRow**, or beside the grid?

Decide: whether the **ScreenCursor** can enter the number column (`h`/`l`, click, wrap width); which rows carry a number and how blank rows count; the column's width and how it is derived from `cellW` and the number of **MdRows**; its colour and whether the cursor's row stands out; whether the status row is indented by it; and what happens when the window is narrower than the column plus one cell.

## Answer

**The Gutter sits beside the grid, outside the ScreenRow model.**

- It is made of no **ScreenCells**: the **ScreenCursor** never enters it, a click there does nothing, and `wrap` is unaffected except through `cols`.
- `gutterCols = digits(mdRows.length) + 1` — the number right-aligned, then one blank separator cell; `gutterW = gutterCols * cellW`. Fixed for the whole **Document** (it does not shrink as you scroll).
- An **MdRow**'s 1-based index appears on its first **ScreenRow**, blank on its continuation **ScreenRows**; every **MdRow** consumes a number, blank rows included; frontmatter is stripped before the parse, so numbering starts at the first body row (vim's absolute `number`).
- `cols = max(1, floor((clientWidth - gutterW) / cellW))`: the `max(1, …)` clamp keeps `wrap` terminating on a window narrower than the Gutter plus one cell.
- One muted colour, the `lineNr` palette variable (`base03`, the same in both palettes); no cursor-row emphasis.
- The status row is not indented: it spans `cols + gutterCols` from column 0, so its right-hand text stays flush with the container edge.
- Each virtual **Row** renders its Gutter cell (number or blank) beside its **Cells**, so the numbers scroll with the rows they label.

