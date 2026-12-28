# 08: Find highlight on a pending find

**What to build:** while a **Find** is pending — `f`, `t`, `F` or `T` pressed and its target character still awaited, a **Count** allowed in front — the **MdRow** beyond the **MdCursor** is colour-coded by occurrence rank. A cell's rank is how many times its `ch` has occurred from the **MdCursor** outward in the search direction, blanks and markup glyphs included, over every **ScreenRow** the **MdRow** wrapped onto. Rank 1 paints plain `--text`, rank 2 bold `--find-warn`, rank 3 bold `--find-error`, rank 4 and beyond the dimmed `--lineNr`, with a rank overriding the cell's own highlight group. `F`/`T` mirror the ranking leftwards so the nearest match behind the cursor is rank 1. The colouring is derived from the pending sequence in **Grid state** and never stored: it appears the instant the find key is pressed and vanishes the instant the find lands, misses or cancels, with nothing lingering.

**Blocked by:** 02 (f and t find a character forward on the MdRow), 03 (F and T find a character backward on the MdRow)

- [ ] a pending `f`, `t`, `F` or `T` ranks the cells of the current MdRow beyond the cursor, in the search direction
- [ ] a rank counts occurrences of the cell's own character, blanks and markup glyphs included
- [ ] the ranking spans every ScreenRow of a wrapped MdRow
- [ ] `F`/`T` rank outward leftwards, the nearest match behind the cursor at rank 1
- [ ] ranks paint plain, bold warn, bold error, then dimmed, overriding the cell's own highlight group
- [ ] the colouring clears when the find lands, misses or cancels, and survives a scroll or a reflow while pending
- [ ] a count in front of the find (`3f`) shows the same ranking
