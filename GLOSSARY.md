# Personal site (vim-style terminal)

A markdown-backed personal site that renders each document as a grid of character cells and is navigated with vim normal-mode keys.

## Language

**Document**:
A parsed markdown source file as the site renders it: an ordered list of **Lines**.

**Line**:
A logical line of a **Document** — a paragraph folds to one, a code block keeps its authored newlines.

**Char**:
The unit of a **Line**: one character with exactly one **highlight group** and, when it is part of one, a link target.
_Avoid_: Glyph, cell

**Highlight group**:
The named semantic role painted onto a **Char** (`text`, `markup.heading.1`, `markup.link.url`, …), keyed by the theme.
_Avoid_: Style, class, token

**Cell**:
One **Char** occupying one column of the rendered grid. One char is one cell, always.
_Avoid_: Column, slot

**Row**:
One horizontal band of the grid: `cols` **Cells**, produced by slicing a **Line**; a **Line** becomes one or more **Rows**.
_Avoid_: Display line, screen line

**Cursor**:
The position in a **Document** that keys act on: a **Line**, a **Cell** in it, and a **desired column**.
_Avoid_: Pointer, caret

**Desired column**:
The screen column a vertical move aims for, kept while a short **Row** clamps the **Cursor**.
_Avoid_: curswant, virtual column
