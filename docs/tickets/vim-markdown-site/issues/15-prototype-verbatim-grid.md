# Prototype: the verbatim grid at two widths

Type: prototype
Status: claimed

## Question

What does the verbatim cell grid actually look like at 80 and at 40 columns?

Build a rough static HTML prototype (no server, no tree-sitter — hand-made or scripted `Line[]`/`Char[]` for one markdown file containing every v1 construct): one `<span>` per cell, a long paragraph wrapped at ~80 and again at ~40, the status/message row, a cursor cell, and the dark palette from `colorscheme.lua`. Link the prototype as an asset.

The goal is to feel whether verbatim reading is pleasant, which syntax glyphs need their own colours, and what breaks at 40 columns.
