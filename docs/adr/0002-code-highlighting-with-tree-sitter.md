# Code highlighting with a tree-sitter grammar per language

Fenced code blocks are tokenised at build time by a tree-sitter grammar chosen from the **Fence language**, painted into a curated eight-group vocabulary (`keyword`, `string`, `comment`, `constant.numeric`, `function`, `type`, `operator`, `punctuation.bracket`) on a `text` base, so one **MdCell** still carries one **Highlight group**. A per-language grammar was chosen over a build-time tokenizer library because the markdown side already parses with tree-sitter and paints repo-owned `highlights.scm` captures, so code tokens arrive as the same vim-style capture names the group vocabulary is already written in.

## Considered Options

- **A build-time JS tokenizer (shiki, Prism, highlight.js) for code fences.** Rejected: it covers every language including `vim` and needs no native builds, but it puts a second highlighting model in the repo — a foreign token vocabulary aliased onto our group names — beside the tree-sitter one that markdown already uses.
- **Stay on `tree-sitter@0.21.1` and highlight only the three languages whose grammars accept that peer range** (typescript, json, html). Rejected: `lua` is the second-most-common fence language in `content/` (43 fences), and both it and `bash` need core 0.25. The bump is verified by the markdown parser's tests rather than assumed from peer ranges.
- **Highlight `vim` fences too.** Rejected: no `tree-sitter-vim` / `-viml` / `-vimdoc` package exists on npm, so `vim` joins `txt`, unlabelled and unknown fences on `markup.raw`.

## Consequences

- `tree-sitter` core moves to 0.25 while `@tree-sitter-grammars/tree-sitter-markdown@0.3.2` declares `^0.21.1`; the grammar's ABI version (14) is still supported, so a failure to parse markdown under 0.25 is a blocker to check before the code grammars land.
- The **Highlight group** vocabulary gains eight code groups, each needing a dark and a light colour in `index.html`, and each language's `highlights.scm` is restricted to emitting only them — no capture dialect creep.
- A highlighted fence paints its unclaimed chars, whitespace and ERROR regions `text`, not `markup.raw`; `markup.raw` stays for inline code spans and for unsupported or unlabelled fences.
- Six native grammar dependencies (`tree-sitter-typescript`, `tree-sitter-javascript`, `@tree-sitter-grammars/tree-sitter-lua`, `tree-sitter-bash`, `tree-sitter-json`, `tree-sitter-html`) join the build, build-time only — the client bundle is unchanged.

## Revisit when

- `@tree-sitter-grammars/tree-sitter-markdown` publishes a release whose peer range covers the core, or 0.25 turns out to break it.
- A `vim` grammar is published to npm, or the site starts writing fences in a language no grammar covers.
- The native grammar deps start failing to build on a Node upgrade, which would make the tokenizer detour the cheaper path.

