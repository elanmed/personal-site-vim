# 11: `H`, `M` and `L` viewport motions

**What to build:** `H` lands the **MdCursor** on the **Viewport**'s first **ScreenRow**, `L` on its last ScreenRow clamped to the Document's last ScreenRow, and `M` on `topScreenRow + floor(rows / 2)` clamped the same way. On the landed ScreenRow the Cursor takes the row's first non-blank cell, falling back to the row's first cell when the row is blank throughout; each is a jump, so the **desired column** becomes the landed screen column. `H`/`M`/`L` are uncountable — a count in front of them drops and the motion runs. The three sit in the Move group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [ ] `H` lands on the viewport's first ScreenRow, first non-blank cell of that row
- [ ] `M` lands on `topScreenRow + floor(rows / 2)`, clamped to the Document's last ScreenRow
- [ ] `L` lands on the viewport's last ScreenRow, clamped to the Document's last ScreenRow
- [ ] a landed row blank throughout falls back to its first cell, and all three reset the desired column to the landed screen column
- [ ] a count before `H`, `M` or `L` is dropped and the motion runs
- [ ] the Move group in the help dialog and the homepage keymap table list `H`, `M` and `L`
- [ ] the homepage's wrapped ScreenRow counts in the e2e specs are re-checked against `09`'s glide specs
