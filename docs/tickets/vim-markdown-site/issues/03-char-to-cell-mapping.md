# Char to cell mapping

Type: grilling
Status: resolved

## Question

Is a cell one char, or one display column?

The browser turns each logical `Line`'s `Char[]` into cells at the viewport width, and `cols = floor(width / cellW)`. Decide: whether `Cell` is `Char` 1:1 or `Char → Cell[]`; how wide chars (CJK, emoji), combining marks, tabs, and blank lines map; whether display widths come from a `wcwidth`-style table or a fixed rule; and what the trailing filler cell of a wide char contains (empty glyph, which group).

## Answer

**One char, one cell.** `Cell` is the `Char` placed in one grid column — no width logic anywhere, so wrap and cursor arithmetic count chars. A wide char (CJK, emoji) or zero-width combining mark misaligns its row; display-width-aware cells are deferred to fog.

**Normalisation happens before the parse**, so tree-sitter offsets, groups and cells agree:

- `\r\n` → `\n`.
- Every tab expanded to spaces at 4-column tab stops (CommonMark's tab rule).
- A blank source line is an empty `Line` (`[]`); a whitespace-only line keeps its spaces as `text` chars; trailing spaces are kept as `text` chars.
- The raw SEO response is the untouched file.
