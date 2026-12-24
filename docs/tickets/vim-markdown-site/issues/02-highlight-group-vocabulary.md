# Highlight group vocabulary

Type: grilling
Status: open
Blocked by: 01

## Question

Which tree-sitter captures become which highlight group names, and what wins when captures nest?

The build walks the tree-sitter tree and paints every source char with one group from a repo-owned `highlights.scm` (vim-style capture names: `markup.heading.1`, `markup.link.label`, `markup.raw`, `punctuation.special`, …). Rendering is verbatim, so the syntax glyphs (`#`, `**`, `[`, `](url)`) are chars too and need groups.

Decide: the full capture → group map for v1's core prose — headings 1–6, paragraph text, strong, emphasis, inline code, fenced code content, fence markers and info string, link label, link destination, list markers, quote markers, blank lines — the priority rule when captures overlap (bold inside a heading, link inside emphasis), the default group for chars no capture claims, and whether the group names are the raw capture names or a repo alias layer.
