# Char to cell mapping

Type: grilling
Status: open

## Question

Is a cell one char, or one display column?

The browser turns each logical `Line`'s `Char[]` into cells at the viewport width, and `cols = floor(width / cellW)`. Decide: whether `Cell` is `Char` 1:1 or `Char → Cell[]`; how wide chars (CJK, emoji), combining marks, tabs, and blank lines map; whether display widths come from a `wcwidth`-style table or a fixed rule; and what the trailing filler cell of a wide char contains (empty glyph, which group).
