# 03: tsx, ts and js fences highlight end to end

**What to build:** A fenced code block whose **Fence language** is `tsx`, `ts`, `js`, `typescript`, `javascript` or `jsx` paints its tokens into the eight code **Highlight groups** on a `text` base, in both themes — the whole vertical path: vocabulary, palette, grammar, query, lookup and the third paint pass. Unlabelled, unsupported (`vim`, `txt`, unknown) fences, inline code spans, the fence lines and the info string render exactly as they do today.

**Blocked by:** 01, 02

- [x] The eight code groups are in the closed vocabulary and coloured in both palettes, with the dark and light hexes from the spec
- [x] The fence-language lookup is a pure function covering every alias in the spec, case-insensitively, first word only, and absent/unknown
- [x] A `tsx` fence paints keywords, strings, comments, numbers, functions, types, operators and brackets among the eight groups
- [x] Whitespace and unclaimed characters in a highlighted fence paint `text`; a fence with a syntax error degrades to partly-coloured, not blank
- [x] The fences stay `punctuation.delimiter` and the info string stays `markup.raw`
- [x] A fence with an absent, unknown or unsupported fence language is wholly `markup.raw`, as is an inline code span
- [x] Every language query emits only the eight code group names; a capture outside the vocabulary fails
- [x] Ticket 02's theme completeness check passes with the new groups

## Comments

- Vocabulary and palette: the eight code groups join `groupNames` in `src/shared/schema.ts`, and `index.html` gains both palettes' hexes and a `[data-group]` rule each. `THEME_SHELL` in `src/server/shell.test.ts` mirrors them, ticket 02's completeness check passes on the eight, and a new case pins the eight hexes for both themes.
- Lookup and pass: `fenceLanguage` in `src/server/fences.ts` is a pure Map lookup over the thirteen spec aliases — first word only, lower-cased — and `codeCaptures` builds the third paint pass (a `text` base capture per highlighted fence content, then its grammar's captures). `paint` now takes block, inline, then code. The base capture uses pattern -1 so it sorts before every query pattern when a token spans the whole content; `paint`'s comment records that contract.
- Grammars: `tree-sitter-typescript` ships only the `typescript` and `tsx` grammars, so `js`/`javascript`/`jsx` need `tree-sitter-javascript`; the spec's Grammars line and ADR 0002's dependency list were amended to say so. Queries live in `src/server/queries/code-highlights.ts` as a `javascriptFamily` fragment plus `typescriptOnly` and `jsx` ones, and a test scans every query source for capture names outside the eight code groups.
- `lua`, `bash`, `json` and `html` resolve from the alias map but have no registered grammar yet, so their fences still paint `markup.raw` — a test pins that, and tickets 04 and 05 replace it. `visit` moved to `src/server/highlights.ts` so `markdown.ts` and `fences.ts` share one tree walker.
- Tests: `fences.test.ts` (every alias, casing, multi-word info string, absent/unknown, the capture scan), `markdown.test.ts` (ts, tsx and js fences, a syntax error degrading to `text`, an unlabelled fence, `vim` and `lua`), `highlights.test.ts` (an out-of-vocabulary capture throws), `shell.test.ts` (the eight hexes).

