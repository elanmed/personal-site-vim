# Personal site (vim-style terminal)

A markdown-backed personal site that renders each document as a grid of character cells and is navigated with vim normal-mode keys.

## Language

**Document**:
A parsed markdown source file as the site renders it: an ordered list of **MdLines**.

**MdLine**:
A logical line of a **Document** — a paragraph folds to one, a code block keeps its authored newlines.
_Avoid_: Line, screen line

**MdCell**:
The unit of an **MdLine**: one character with exactly one **highlight group** and, when it is part of one, a link target.
_Avoid_: Char, glyph

**Highlight group**:
The named semantic role painted onto a **ScreenCell** (`text`, `markup.heading.1`, `markup.link.url`, …), keyed by the theme.
_Avoid_: Style, class, token

**MdRow**:
One band of the wrapped **Document**: up to `cols` **ScreenCells**, produced by slicing an **MdLine**; an **MdLine** becomes one or more **MdRows**. It depends on `cols` alone — scroll and viewport height leave it alone.
_Avoid_: Display line

**ScreenCell**:
One **MdCell** occupying one column of an **MdRow**, or the filler that pads the **MdRow** out to `cols`.
_Avoid_: Column, slot

**ScreenRow**:
An **MdRow** as placed in the **Viewport**, counted from `topRow`.
_Avoid_: Screen line

**Viewport**:
The visible window onto the **MdRows**: a `topRow` and a height in rows.

**ScreenCursor**:
An **MdCursor**'s position in the **Viewport**: a **ScreenRow** and a cell in it. Derived, never stored.

**MdCursor**:
The position in a **Document** that keys act on: an **MdLine**, an **MdCell** in it, and a **desired column**.
_Avoid_: Pointer, caret

**Desired column**:
The screen column a vertical move aims for, kept unclamped while a short **MdRow** clamps the **MdCursor**.
_Avoid_: curswant, virtual column
