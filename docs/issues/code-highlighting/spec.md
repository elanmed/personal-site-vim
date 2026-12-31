# Spec: code highlighting

## Problem Statement

The blog's posts carry more than a hundred fenced code blocks — mostly `tsx` (57) and `lua` (43) — and every one of them renders as one flat green block: the fence's content is a single **Highlight group**, `markup.raw`. A reader cannot tell a keyword from a string or a comment, so code examples read as prose that happens to be green.

## Solution

A fenced code block is tokenised at build time by the tree-sitter grammar its **Fence language** selects, and its **MdCells** are painted into eight new **Highlight groups** — `keyword`, `string`, `comment`, `constant.numeric`, `function`, `type`, `operator`, `punctuation.bracket` — on a `text` base, with a dark and a light colour each, drawn from the site's existing base16 palettes. Inline code spans, unlabelled fences and fences in a language the site does not support keep `markup.raw` as they are today.

## User Stories

1. As a reader, I want keywords in a code fence coloured differently from strings, so that I can see the shape of an example at a glance.
2. As a reader, I want comments dimmed to grey, so that I can skip past them.
3. As a reader, I want numbers and literals coloured apart from identifiers, so that a config snippet reads like it does in my editor.
4. As a reader, I want a highlighted fence's whitespace, commas and unclaimed characters in the default foreground, so that only semantic tokens carry colour.
5. As a reader, I want the fence's backticks and info string to keep their own groups, so that the fence itself still looks like a fence.
6. As a reader, I want a fence with no info string to render exactly as it does today, so that an unlabelled snippet is never half-coloured.
7. As a reader, I want a fence labelled in a language the site does not support (`vim`, `txt`, anything unknown) to render exactly as it does today.
8. As a reader, I want a fence whose code has a syntax error to still show whatever tokens the grammar claims, with the rest in the default foreground, so that a typo in an example does not blank the highlighting out.
9. As a reader, I want the same highlighting in both themes with colours that sit beside the surrounding palette, so that a `gt` toggle never makes code unreadable.
10. As a reader, I want `ts`, `typescript`, `tsx`, `js`, `javascript`, `jsx`, `lua`, `bash`, `sh`, `shell`, `zsh`, `json` and `html` to all highlight, so that the aliases I habitually write in other repos work here.
11. As a reader, I want an info string that carries more than a language (`ts title="x"`) to still highlight as that language.
12. As a reader, I want the alias to match whatever case I type it in.
13. As a reader, I want my inline code spans left alone, so that a one-word identifier in a sentence is not coloured as a fragment out of context.
14. As the author, I want highlighting computed at build time, so that the client bundle does not grow and no parser ships to the browser.
15. As the author, I want the eight code groups to join the closed **Highlight group** vocabulary, so that a query emitting a capture outside the vocabulary fails rather than silently falling back.
16. As the author, I want every group in the vocabulary to have a colour in both palettes, so that a group added without a colour cannot render invisible.
17. As the author, I want a new language supported by adding a grammar, a query file and an alias row, so that the next language is mechanical work.
18. As the author, I want each language's query restricted to the eight code groups, so that the capture dialect does not creep into the vocabulary.
19. As the author, I want code highlighting to reuse the existing paint rule rather than a second painting mechanism, so that the ordering rules stay in one place.
20. As the author, I want the decision recorded in an ADR, so that a future reader understands why code uses tree-sitter grammars rather than a tokenizer library.

## Implementation Decisions

- **Engine**: a tree-sitter grammar per language, painted by repo-owned `highlights.scm` queries through the existing capture/paint pipeline. A build-time tokenizer library (shiki, Prism, highlight.js) was rejected — see ADR 0002.
- **Core bump**: `tree-sitter` moves from 0.21.1 to 0.25, needed for `tree-sitter-bash` (peer `^0.25.0`) and the maintained `@tree-sitter-grammars/tree-sitter-lua` (peer `^0.22.4`). The markdown grammar stays at `@tree-sitter-grammars/tree-sitter-markdown@0.3.2`, whose declared peer range is `^0.21.1`; its grammar ABI (14) is still supported by core 0.25, so the bump is verified by the existing markdown tests before any code grammar lands. If the markdown parse breaks under 0.25, the fallback is core 0.21.1 with only the three grammars that accept it (typescript, json, html) — or, failing that, the tokenizer detour ADR 0002 names.
- **Grammars**: `tree-sitter-typescript` (ts and tsx), `tree-sitter-javascript` (js/javascript/jsx — the typescript package ships only the typescript and tsx grammars), `@tree-sitter-grammars/tree-sitter-lua`, `tree-sitter-bash`, `tree-sitter-json`, `tree-sitter-html`. No `vim` grammar exists on npm; `vim` fences stay unhighlighted.
- **Fence language**: the first word of the fence's info string, lower-cased, looked up in a flat alias map — `ts`/`typescript` → typescript, `tsx` → tsx, `js`/`javascript`/`jsx` → javascript, `lua` → lua, `bash`/`sh`/`shell`/`zsh` → bash, `json` → json, `html` → html. Absent, unrecognised or unsupported leaves the fence painting `markup.raw` exactly as today.
- **Pass placement**: code highlighting is a third paint pass, after the block and inline passes, over the fence content spans only. The pass carries a base capture spanning the whole fence content painted `text`, then the language's captures; the existing paint rule (largest span first, smallest last) already puts the tokens over the base, so no new painting mechanism is introduced.
- **Vocabulary**: eight new **Highlight groups** join the closed vocabulary — `keyword`, `string`, `comment`, `constant.numeric`, `function`, `type`, `operator`, `punctuation.bracket` — each with a dark and a light colour:
  - dark — `keyword` `#b294bb`, `string` `#b5bd68`, `comment` `#969896`, `constant.numeric` `#de935f`, `function` `#f0c674`, `type` `#8abeb7`, `operator` `#81a2be`, `punctuation.bracket` `#a3685a`
  - light — `keyword` `#8959a8`, `string` `#718c00`, `comment` `#8e908c`, `constant.numeric` `#f5871f`, `function` `#eab700`, `type` `#3e999f`, `operator` `#4271ae`, `punctuation.bracket` `#a3685a`
- **Query discipline**: each language's query emits only those eight capture names; the vocabulary schema rejects anything else at build time.
- **Errors and unclaimed chars**: no ERROR-node capture. Whatever the grammar manages to claim is painted, and the fence content's remaining chars stay on the `text` base — so a fence with a syntax error degrades to partly coloured code, not to a blank.
- **Unchanged**: the fence lines stay `punctuation.delimiter`, the info string stays `markup.raw`, inline code spans stay `markup.raw`, and fences that are unlabelled or unsupported stay wholly `markup.raw`.

## Testing Decisions

- A good test asserts whole **MdRow** run literals — the label of every character in one literal — not individual cells, so it reads as the row a reader sees.
- **Seam 1 — `parseDocument`**: the existing highest seam, exercised through the `painted()` helper in the markdown tests. Every fence-highlighting behaviour is asserted there: a highlighted fence's tokens and `text` base, the info string and fence lines, an unlabelled fence, an unsupported fence, an alias, a multi-word info string, and a fence with a syntax error.
- **Seam 2 — fence-language lookup**: a pure function (info string → grammar) tested directly, the same tier as the paint helper's tests, covering every alias, casing, extra words, and the absent/unknown cases.
- **Seam 3 — theme completeness**: a new node-tier test reading the page shell through `fsDeps` and asserting every **Highlight group** in the vocabulary has a colour declaration in both palettes, each referencing a palette variable defined in that same palette. It lands green on the current fifteen groups and catches the next group added without a colour. The eight code groups' hexes are pinned in the tests that add them.
- No new e2e specs: the visual result is covered by `parseDocument` plus the palette declarations.

## Out of Scope

- Highlighting inline code spans.
- A `vim` grammar, or any language beyond tsx/ts/js, lua, bash, json, html.
- Client-side parsing, or any change to the client bundle.
- Changes to the markdown queries, the paint rule, or the group vocabulary beyond the eight code groups.
- Code backgrounds, line numbers inside fences, or copy-to-clipboard affordances.

## Further Notes

- Decision record: [ADR 0002](../../adr/0002-code-highlighting-with-tree-sitter.md); vocabulary: **Fence language** in `GLOSSARY.md`.
- Content contains no tabs and no indented or list-nested fences, so fence content spans map straight back to source offsets and the no-tab check is unaffected.

