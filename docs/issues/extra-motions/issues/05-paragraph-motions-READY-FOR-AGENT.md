# 05: `{` and `}` paragraph motions

**What to build:** a **Paragraph** is a run of non-blank **MdRows** bounded by blank ones. `}` moves the Cursor to the blank **MdRow** that closes the current paragraph and `{` to the blank one above it, both at column 0; from a blank row, `}` reaches the next blank row. At the Document's ends the motion clamps to its first or last MdRow at column 0 instead of failing. Counts repeat the step and stop when no further blank row lies that way.

**Blocked by:** None (can start immediately)

- [ ] `}` lands on the next blank MdRow at column 0, and from a blank row reaches the following blank row
- [ ] `{` lands on the previous blank MdRow at column 0
- [ ] Both clamp at the Document's first/last MdRow
- [ ] `2}` steps two paragraphs where they exist and stops at the last one otherwise
- [ ] The help dialog lists `{` and `}` in the Move group
