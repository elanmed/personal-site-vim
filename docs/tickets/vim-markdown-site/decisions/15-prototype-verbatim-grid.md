# Prototype: the verbatim grid at two widths

Type: prototype
Status: resolved

## Question

What does the verbatim cell grid actually look like at 80 and at 40 columns?

Build a rough static HTML prototype (no server, no tree-sitter — hand-made or scripted `Line[]`/`Char[]` for one markdown file containing every v1 construct): one `<span>` per cell, a long paragraph wrapped at ~80 and again at ~40, the status/message row, a cursor cell, and the dark palette from `colorscheme.lua`. Link the prototype as an asset.

The goal is to feel whether verbatim reading is pleasant, which syntax glyphs need their own colours, and what breaks at 40 columns.

## Answer

The prototype is `prototype/verbatim-grid.html` — hand-made `Line[]`/`Char[]` for one document with every v1 construct, rendered at 80 and 40 columns with ticket 08's palette, a cursor cell at 3:10 and the status/message row.

Verdict: looks beautiful — verbatim reading holds up at both widths, and ticket 08's colour mapping reads well with no syntax glyph needing its own extra group. At 40 columns the long paragraph reflows cleanly (6 rows vs 3 at 80), inline markup wraps at word boundaries, `[link](https://example.com)` stays whole, short lines are unchanged and the status message fits; only tokens longer than 40 chars would hit ticket 04's hard edge break.
