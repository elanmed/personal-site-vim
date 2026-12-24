# Highlight group vocabulary

Type: grilling
Status: resolved
Blocked by: 01

## Question

Which tree-sitter captures become which highlight group names, and what wins when captures nest?

The build walks the tree-sitter tree and paints every source char with one group from a repo-owned `highlights.scm` (vim-style capture names: `markup.heading.1`, `markup.link.label`, `markup.raw`, `punctuation.special`, …). Rendering is verbatim, so the syntax glyphs (`#`, `**`, `[`, `](url)`) are chars too and need groups.

Decide: the full capture → group map for v1's core prose — headings 1–6, paragraph text, strong, emphasis, inline code, fenced code content, fence markers and info string, link label, link destination, list markers, quote markers, blank lines — the priority rule when captures overlap (bold inside a heading, link inside emphasis), the default group for chars no capture claims, and whether the group names are the raw capture names or a repo alias layer.

## Answer

Group names are the capture names themselves: repo-owned `highlights.scm` for the block grammar and one for the inline grammar, modern nvim-treesitter `markup.*` dialect, no alias layer.

**Vocabulary (15 groups)**

- `text` — default for every char no capture claims: paragraph prose, spaces, blank lines, escapes and hard line breaks, and out-of-scope nodes (tables, strikethrough, images, HTML), which get no capture and render plain.
- `markup.heading.1` … `markup.heading.6` — heading content; level rides in the capture, the query pinning the marker (`(atx_heading (atx_h1_marker) (inline) @markup.heading.1)`); setext headings captured through `(setext_heading (paragraph (inline) @markup.heading.1))`.
- `punctuation.special` — heading `#` markers, setext `===`/`---` underlines, container indentation (`block_continuation` that is not a `>`).
- `markup.quote` — `>` quote markers.
- `markup.list` — list markers (`-`, `*`, `+`, `1.`, `1)`).
- `punctuation.delimiter` — `*`/`_` emphasis delimiters, code-span backticks, link brackets `[ ] ( )`, link-title quotes, code-fence fences (```` ``` ````, `~~~`), autolink `< >`.
- `markup.strong` — bold text.
- `markup.italic` — italic text.
- `markup.raw` — inline code content, fenced code content, and the fence info string.
- `markup.link.label` — link label text.
- `markup.link.url` — link destination and autolink URLs.

**Paint rule (overlapping captures)**

- Paint the block pass first, then the inline pass; within a pass paint the largest span first, the smallest last — last write wins, so inner markup beats outer context and no rank table is maintained.
- Equal spans tie-break by later pattern in the `.scm`; never by engine return order (matches are not document-ordered).
- One char carries one group: `***x***` resolves to the innermost capture, attributes do not combine.
