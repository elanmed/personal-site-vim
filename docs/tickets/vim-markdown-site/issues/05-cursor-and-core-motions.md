# Cursor position model and core motions

Type: grilling
Status: resolved
Blocked by: 04

## Question

What is the cursor's state, and what exactly does each core key do?

Cursor is `(line, col)`; `j`/`k` move by screen row and there is no `gj`/`gk`. Decide: the state (does it keep a desired column across `j`/`k`?); how the cursor projects onto a wrapped row; `h`/`l` at wrap breaks and line ends (vim's virtual column past the last char, or clamped to the last char?); `0`, `^`, `$` on a wrapped line (is `$` the logical line's end or the last screen row's end?); word classes behind `w`/`b`/`e`; `gg`/`G`; count semantics (`5j`, `3w`); `Ctrl-D`/`Ctrl-U` (half a viewport rounded how? does the cursor follow, and how does it clamp at the document ends?); and how the cursor cell is painted (block over the cell, dedicated group/class, on a filler cell).

## Answer

**State.** `{ line, col, curswant }`. `line` is a logical **Line** index and `col` a **Char** index in it — always a real Char, never past the end; an empty Line puts the cursor at col 0 on its blank Row. Screen position (which **Row** of the Line, which cell in the Row) is derived from the current wrap and never stored. `curswant` is the desired *screen* column, kept unclamped (a move that clamps it does not overwrite it) and re-applied on the next vertical move; every horizontal move and every jump sets it to the landed screen column.

**Vertical.** `j`/`k` move one **Row** down/up, landing in `curswant` (clamped to the Row's length), so crossing a short tail Row loses nothing on the way back.

**h / l.** Walk the logical Char sequence: `l` at a Row's last cell continues to the next Row's first cell (`col + 1` in the Line), `h` crosses back. Clamped at the Line's ends — no virtual column past the last Char.

**0 / ^ / $.** All three target the logical Line: `0` → col 0; `^` → first non-blank Char (last Char on an all-blank Line, col 0 on an empty Line); `$` → last Char. Each sets `curswant` to the landed screen column.

**w / b / e.** A word is a maximal non-blank run (vim's `W`/`B`/`E` rule); there are no word-char/punctuation classes. Motions cross Line boundaries — the Document is one stream, blank Lines skipped — and clamp at the Document ends.

**gg / G.** First and last Line of the Document, landing on the first non-blank Char (same rule as `^`), setting `curswant`.

**Counts.** None in v1: digits are not a count prefix. `5j`, `3w`, `5G` are unmatched keys.

**Ctrl-D / Ctrl-U.** `half = max(1, floor(rows / 2))` Rows, where `rows` is the body height (grid height less the status/message row). The cursor moves `half` Rows by the same vertical-motion rule as `j`/`k` (honouring `curswant`), clamped at the Document ends; the scroll offset is then adjusted minimally to keep the cursor's Row visible (the offset's own rules belong to the scroll/virtualization ticket).

**Cursor paint.** A `Cursor` **Highlight group** (a theme CSS-variable block like every other group, ported from `colorscheme.lua`): the cursor's **Cell** renders with `Cursor`'s fg/bg in place of the Char's own group, so a cursor on `markup.heading.1` reads as a solid block. Legal on any cell, filler included. Repainted by swapping the class on the two affected cell spans — no Row re-render.
