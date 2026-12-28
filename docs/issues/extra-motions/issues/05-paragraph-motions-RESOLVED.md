# 05: `{` and `}` paragraph motions

**What to build:** a **Paragraph** is a run of non-blank **MdRows** bounded by blank ones. `}` moves the Cursor to the blank **MdRow** that closes the current paragraph and `{` to the blank one above it, both at column 0; from a blank row, `}` reaches the next blank row. At the Document's ends the motion clamps to its first or last MdRow at column 0 instead of failing. Counts repeat the step and stop when no further blank row lies that way.

**Blocked by:** None (can start immediately)

- [x] `}` lands on the next blank MdRow at column 0, and from a blank row reaches the following blank row
- [x] `{` lands on the previous blank MdRow at column 0
- [x] Both clamp at the Document's first/last MdRow
- [x] `2}` steps two paragraphs where they exist and stops at the last one otherwise
- [x] The help dialog lists `{` and `}` in the Move group

## Comments

`{` and `}` are the `paragraph-back` and `paragraph-forward` motions in `moveMdCursor`, both countable: each scans the **MdRows** in its direction for the first blank one and lands there at column 0, clamping to the Document's first or last MdRow at column 0 when no blank row lies that way. Two deliberate departures from vim: the clamp lands on column 0 rather than the last MdRow's first non-blank, and a count past the last paragraph clamps instead of cancelling (decisions 10 and 05). Both take the count and are listed in the Move keymap group, and the homepage keymap table repeats the keymaps (§16.2), so it gained the `{` and `}` rows too, which shifted the homepage's MdRow, below-fold row and total wrapped ScreenRow counts in the e2e specs.
