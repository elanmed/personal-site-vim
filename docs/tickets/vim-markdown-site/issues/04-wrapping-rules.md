# Wrapping rules and row tails

Type: grilling
Status: resolved

## Question

How does a logical line wrap into screen rows, and what fills a row's tail?

Decide: where breaks are allowed (after whitespace only? code blocks too? punctuation? URLs and other overlong tokens — break mid-token at the row edge?); whether the whitespace at a break is kept or dropped; wrapped rows of blockquotes, lists and code blocks — any continuation prefix or hanging indent, or does the line simply continue at column 0 (verbatim: the `> ` and `- ` glyphs are already chars in the line); and what the unused tail cells of a short row hold (empty glyph, `" "`, which group).

## Answer

**Rows are greedy, prefix-free slices of a `Line`'s chars.**

- While chars remain: take the longest chunk of the remainder that fits in `cols` cells. If the whole remainder fits it is the last row; otherwise, if the chunk contains whitespace, end the row after its last whitespace — that space is the row's final char, so a wrapped row is full width and no char is lost. If the chunk contains no whitespace (a token longer than `cols`), end the row at the row edge, mid-token.
- The same rule for prose and code-block lines; `Line` carries no kind.
- No prefix or indent on continuation rows: row two starts at column 0 with the next chunk.
- Every row is exactly `cols` cells: unused tail cells are `ch: " "`, group `text`. An empty `Line` is one blank row of `cols` spaces.
