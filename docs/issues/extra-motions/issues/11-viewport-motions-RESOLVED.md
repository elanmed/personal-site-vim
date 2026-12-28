# 11: `H`, `M` and `L` viewport motions

**What to build:** `H` lands the **MdCursor** on the **Viewport**'s first **ScreenRow**, `L` on its last ScreenRow clamped to the Document's last ScreenRow, and `M` on `topScreenRow + floor(rows / 2)` clamped the same way. On the landed ScreenRow the Cursor takes the row's first non-blank cell, falling back to the row's first cell when the row is blank throughout; each is a jump, so the **desired column** becomes the landed screen column. `H`/`M`/`L` are uncountable — a count in front of them drops and the motion runs. The three sit in the Move group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [x] `H` lands on the viewport's first ScreenRow, first non-blank cell of that row
- [x] `M` lands on `topScreenRow + floor(rows / 2)`, clamped to the Document's last ScreenRow
- [x] `L` lands on the viewport's last ScreenRow, clamped to the Document's last ScreenRow
- [x] a landed row blank throughout falls back to its first cell, and all three reset the desired column to the landed screen column
- [x] a count before `H`, `M` or `L` is dropped and the motion runs
- [x] the Move group in the help dialog and the homepage keymap table list `H`, `M` and `L`
- [x] the homepage's wrapped ScreenRow counts in the e2e specs are re-checked against `09`'s glide specs

## Comments

`H`, `M` and `L` are the `viewport-top`, `viewport-middle` and `viewport-bottom` motions: each clamps its landing ScreenRow to the Document's last one and lands on that row's first non-blank cell, falling back to col 0 when the row is blank throughout, with the desired column reset to the landed screen column. None is in `COUNTED_MOTIONS`, so a count before them drops and the motion runs. They follow `{`/`}` in the Move keymap group, which the help dialog and the homepage keymap table repeat, shifting the homepage table's later MdRows and the wrapped ScreenRow totals the e2e specs assert.

Two notes for the tickets still open. Ticket 12 and 13's `(`/`)` and `+`/`-`/`Enter` belong in Move ahead of `H`/`M`/`L` per §16.2's listing, so those tickets insert above them. The last checkbox's cross-check against `09`'s glide specs is still owed: `09` is unlanded, so only the homepage's own e2e counts (`183`→`195` total ScreenRows, `54`→`57` MdRows, `BELOW_FOLD_KEYMAP_ROWS` `13`→`16`) were re-checked.
