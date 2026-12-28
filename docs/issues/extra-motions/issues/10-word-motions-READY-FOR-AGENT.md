# 10: `W`, `B`, `E` and `gE` WORD motions

**What to build:** a **WORD** is a maximal run of non-blank **MdCells** within an **MdRow** — every non-blank cell belongs to exactly one WORD, markup glyphs and punctuation included, and blanks alone separate them. `W`, `B` and `E` step across WORDs with `w`/`b`/`e`'s rules verbatim — same row-crossing, same clamping at the Document ends — landing on a WORD's first cell (`W`, `B`) or last cell (`E`); `gE` is the `ge` twin, landing on the last cell of the previous WORD. All four are countable, repeating the single step, and all four sit in the Word group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [ ] `W` lands on the first cell of the next WORD
- [ ] `B` lands on the first cell of the previous WORD
- [ ] `E` lands on the last cell of the current or next WORD
- [ ] `gE` lands on the last cell of the previous WORD
- [ ] punctuation and markup glyphs join the WORD beside them, blanks alone separating WORDs
- [ ] a count repeats the single step (`3W`, `2gE`), stopping at the last step that could move
- [ ] the Word group in the help dialog and the homepage keymap table list `W`, `B`, `E` and `gE`
