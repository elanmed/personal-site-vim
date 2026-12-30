# Mouse interaction

Type: grilling

## Question

What does the mouse do in the grid?

The user wants a left click to move the **Cursor**. Decide: what a click on a **Cell** does (Cursor moves to that Cell's `(line, col)`; is the desired column set to the clicked screen column?); what a click on a filler cell — a Row tail space, an empty Line — does (clamp to the last `Char` of that Row?); whether a click on a link run follows the link or only moves the Cursor (cross-reference with **Link model and `gf`**); what clicking the status Row or outside the grid does; whether a click clears a pending `<Space>` leader state; what a click during a scroll does (settle first via the scroll-end rule, then place the Cursor at the clicked Cell?); whether double click, drag/selection, right click, or middle click do anything at all, or are explicitly out; and whether text selection is disabled on the grid.

## Answer

**One gesture: a single left click.** Clicking a Cell where `gf` resolves follows the link, through the same resolution rule and the same navigation handler as `gf` (whether the `[ ] ( )` delimiters are part of that run is the link-model ticket's decision — both keys obey it). Clicking any other Cell moves the **Cursor** to that Cell's `(line, col)`, with the desired column set to the clicked screen column.

**Edges.** A click on a filler Cell (a Row tail, an empty Line) clamps to the last `Char` of that Row (col 0 for an empty Line). A click on the status Row or outside the grid does nothing. A click clears a pending `<Space>` leader state. A click that arrives mid-scroll settles the scroll first (the scroll-end rule), then applies to the Cell under the pointer.

**Everything else is inert.** Text selection is disabled on the grid (`user-select: none`), so drag and double click do not paint a browser selection across Cells. Double click is simply two single clicks. Drag, right click (the browser's own context menu stays) and middle click have no app behaviour. The wheel remains the native scroll.

**Link affordance.** A **Link run** — every Cell where `gf` resolves — underlines and shows `cursor: pointer` when the pointer is over the run or the **Cursor** sits in it; the whole run, across every ScreenRow it wrapped onto, and either signal alone is enough. Both sit behind `@media (hover: hover) and (pointer: fine)`, so a coarse pointer never underlines. The underline is a decoration marker attribute, not a Highlight group.

