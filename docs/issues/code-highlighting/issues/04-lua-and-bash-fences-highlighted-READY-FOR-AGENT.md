# 04: lua and bash fences highlight

**What to build:** A fenced code block whose **Fence language** is `lua`, `bash`, `sh`, `shell` or `zsh` paints its tokens into the eight code groups on a `text` base, using the pipeline ticket 03 built — no new plumbing, just the grammars, queries and alias rows.

**Blocked by:** 03

- [ ] `lua` and `bash` grammar dependencies are installed and their queries emit only the eight code groups
- [ ] A `lua` fence and a `bash` fence each assert their painted rows, tokens over a `text` base
- [ ] The aliases `sh`, `shell` and `zsh` highlight as bash; every supported language still highlights in both themes
- [ ] Fences labelled in any language still unsupported stay wholly `markup.raw`

