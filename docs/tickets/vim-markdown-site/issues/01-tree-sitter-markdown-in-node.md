# Tree-sitter markdown in Node

Type: research
Status: claimed

## Question

How do we get a tree-sitter markdown parse tree and its highlight captures in Node?

Facts needed: which packages provide the markdown grammars (the block grammar and the inline grammar — are they one package or two, and how does the inline grammar get applied over inline ranges?), how a Node binding loads them (`node-tree-sitter` native addon vs `web-tree-sitter` WASM; prebuilds, Node 24 support, ESM), how a compiled query (`highlights.scm`) is run against a tree and what a capture returns (node ranges, capture names, match metadata), how overlapping/nested captures are ordered so a priority rule can be defined (including whether `#set!` predicates / priority metadata are honoured), and what the grammar's node types are for v1's core prose (headings, paragraphs, emphasis/strong, inline code, links, lists, blockquotes, fenced code blocks) — plus whether a `text`/plain node covers untagged text.

Cite primary sources (grammar repos, binding docs/source).
