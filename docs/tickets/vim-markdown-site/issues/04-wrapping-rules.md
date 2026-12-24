# Wrapping rules and row tails

Type: grilling
Status: open

## Question

How does a logical line wrap into screen rows, and what fills a row's tail?

Decide: where breaks are allowed (after whitespace only? code blocks too? punctuation? URLs and other overlong tokens — break mid-token at the row edge?); whether the whitespace at a break is kept or dropped; wrapped rows of blockquotes, lists and code blocks — any continuation prefix or hanging indent, or does the line simply continue at column 0 (verbatim: the `> ` and `- ` glyphs are already chars in the line); and what the unused tail cells of a short row hold (empty glyph, `" "`, which group).
