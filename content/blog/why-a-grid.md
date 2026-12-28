---
title: Why a grid
description: Every page is a character grid, navigated with vim normal-mode keys.
---

**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)

---

# Why a grid

Most sites hand you a scrolling div and a scrollbar. This one hands you a grid of character cells — the same thing a terminal emulator gives a text editor — and lets you move through it with `hjkl`.

## A page is a document

A markdown file becomes a **Document**: an ordered list of **MdRows**, each row a list of cells. Nothing is styled into existence at read time; the source is what you see, syntax glyphs included.

## Cursor first

Because the page is a grid, the cursor is real: `gg` and `G` jump to a row, `w` and `b` step across words, `gf` follows the link under the cursor. See [Markdown in v1](/blog/markdown-in-v1) for what the renderer supports today.
