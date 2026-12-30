# The WORD unit

Type: grilling Blocked by: 19

## Question

What does `W`/`B`/`E`/`gE` step across, and how does it relate to **Word**?

## Answer

A **WORD** is a maximal run of non-blank **MdCells** within an **MdRow** — every non-blank cell belongs to exactly one WORD, whatever its class: keyword, punctuation or markup glyph. Blank cells alone separate WORDs, so `https://x.y/(a)` is one WORD where it is many **Words**.

`W`/`B`/`E` reuse `w`/`b`/`e`'s stepping verbatim, keyed on WORD runs instead of **Word** runs — same row-crossing, same clamping at the Document ends: `W` lands on a WORD's first cell, `B` on the previous WORD's first cell, `E` on the current or next WORD's last cell, `gE` on the previous WORD's last cell.

**Record**: the **WORD** term in `GLOSSARY.md` beside **Word**, and the `W`/`B`/`E`/`gE` bullet in spec §12.2.

