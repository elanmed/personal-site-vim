# Cursor position model and core motions

Type: grilling
Status: open
Blocked by: 04

## Question

What is the cursor's state, and what exactly does each core key do?

Cursor is `(line, col)`; `j`/`k` move by screen row and there is no `gj`/`gk`. Decide: the state (does it keep a desired column across `j`/`k`?); how the cursor projects onto a wrapped row; `h`/`l` at wrap breaks and line ends (vim's virtual column past the last char, or clamped to the last char?); `0`, `^`, `$` on a wrapped line (is `$` the logical line's end or the last screen row's end?); word classes behind `w`/`b`/`e`; `gg`/`G`; count semantics (`5j`, `3w`); `Ctrl-D`/`Ctrl-U` (half a viewport rounded how? does the cursor follow, and how does it clamp at the document ends?); and how the cursor cell is painted (block over the cell, dedicated group/class, on a filler cell).
