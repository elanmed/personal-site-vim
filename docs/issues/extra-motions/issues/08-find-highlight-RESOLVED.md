# 08: Find highlight on a pending find

**What to build:** while a **Find** is pending — `f`, `t`, `F` or `T` pressed and its target character still awaited, a **Count** allowed in front — the **MdRow** beyond the **MdCursor** is colour-coded by occurrence rank. A cell's rank is how many times its `ch` has occurred from the **MdCursor** outward in the search direction, blanks and markup glyphs included, over every **ScreenRow** the **MdRow** wrapped onto. Rank 1 paints plain `--text`, rank 2 bold `--find-warn`, rank 3 bold `--find-error`, rank 4 and beyond the dimmed `--lineNr`, with a rank overriding the cell's own highlight group. `F`/`T` mirror the ranking leftwards so the nearest match behind the cursor is rank 1. The colouring is derived from the pending sequence in **Grid state** and never stored: it appears the instant the find key is pressed and vanishes the instant the find lands, misses or cancels, with nothing lingering.

**Blocked by:** 02 (f and t find a character forward on the MdRow), 03 (F and T find a character backward on the MdRow)

- [x] a pending `f`, `t`, `F` or `T` ranks the cells of the current MdRow beyond the cursor, in the search direction
- [x] a rank counts occurrences of the cell's own character, blanks and markup glyphs included
- [x] the ranking spans every ScreenRow of a wrapped MdRow
- [x] `F`/`T` rank outward leftwards, the nearest match behind the cursor at rank 1
- [x] ranks paint plain, bold warn, bold error, then dimmed, overriding the cell's own highlight group
- [x] the colouring clears when the find lands, misses or cancels, and survives a scroll or a reflow while pending
- [x] a count in front of the find (`3f`) shows the same ranking

## Comments

`findHighlightRanks` in `src/client/cursor.ts` derives the per-cell ranks for an MdRow from the cursor and a find motion; `pendingFindMotion` in `src/client/keys.ts` reads the pending sequence for an awaited `f`/`t`/`F`/`T`. `Grid.tsx` memoizes the ranks from `state.pending` and the cursor and paints them as `data-find-rank` on each cell, overriding the cell's highlight group via CSS in `index.html` with new `--find-warn` and `--find-error` theme variables.
