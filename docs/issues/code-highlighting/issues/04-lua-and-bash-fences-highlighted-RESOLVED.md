# 04: lua and bash fences highlight

**What to build:** A fenced code block whose **Fence language** is `lua`, `bash`, `sh`, `shell` or `zsh` paints its tokens into the eight code groups on a `text` base, using the pipeline ticket 03 built — no new plumbing, just the grammars, queries and alias rows.

**Blocked by:** 03

- [x] `lua` and `bash` grammar dependencies are installed and their queries emit only the eight code groups
- [x] A `lua` fence and a `bash` fence each assert their painted rows, tokens over a `text` base
- [x] The aliases `sh`, `shell` and `zsh` highlight as bash; every supported language still highlights in both themes
- [x] Fences labelled in any language still unsupported stay wholly `markup.raw`

## Comments

- Grammars: `@tree-sitter-grammars/tree-sitter-lua` and `tree-sitter-bash` added to `dependencies` and registered in `codeGrammars` in `src/server/fences.ts`; `json`/`html` still resolve from the alias map with no registered grammar and paint `markup.raw`.
- Queries: `lua` and `bash` queries in `src/server/queries/code-highlights.ts`, emitting only the eight code group names. Lua's word operators (`and`/`or`/`not`) stay `keyword`; the operator captures enumerate punctuation operators so they do not override. Bash captures strings (including raw, ansi-c and translated) and `(heredoc_body)` but not the heredoc markers, and leaves `$` inside strings to the string capture. Shared `brackets` fragment extracted across the query families.
- Tests: `markdown.test.ts` covers lua and bash fences, lua word operators, bash function definitions, strings and heredocs, a bash string's `$`, `sh`/`shell`/`zsh` aliasing to bash, and `json` staying wholly `markup.raw`; the existing capture scan covers the new queries, and the theme completeness check covers the eight groups in both palettes.
- Docs: ADR 0002 and the spec's Grammars line now name `@tree-sitter-grammars/tree-sitter-lua`.

