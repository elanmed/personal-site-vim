# 10: `W`, `B`, `E` and `gE` WORD motions

**What to build:** a **WORD** is a maximal run of non-blank **MdCells** within an **MdRow** — every non-blank cell belongs to exactly one WORD, markup glyphs and punctuation included, and blanks alone separate them. `W`, `B` and `E` step across WORDs with `w`/`b`/`e`'s rules verbatim — same row-crossing, same clamping at the Document ends — landing on a WORD's first cell (`W`, `B`) or last cell (`E`); `gE` is the `ge` twin, landing on the last cell of the previous WORD. All four are countable, repeating the single step, and all four sit in the Word group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [x] `W` lands on the first cell of the next WORD
- [x] `B` lands on the first cell of the previous WORD
- [x] `E` lands on the last cell of the current or next WORD
- [x] `gE` lands on the last cell of the previous WORD
- [x] punctuation and markup glyphs join the WORD beside them, blanks alone separating WORDs
- [x] a count repeats the single step (`3W`, `2gE`), stopping at the last step that could move
- [x] the Word group in the help dialog and the homepage keymap table list `W`, `B`, `E` and `gE`

## Comments

`W`, `B`, `E` and `gE` are the `WORD-forward`, `WORD-back`, `WORD-end` and `WORD-end-back` motions: the four word motions now take a cell-class function in their options, and `cellBlankClass` (blank vs non-blank) keys them on WORD runs where `cellWordClass` keys `w`/`b`/`e`/`ge` on Word runs. They are counted like the other word motions, and the four bindings sit in the Word keymap group after `ge`, with the homepage keymap table repeating them and shifting its later MdRows and the e2e specs' totals.
