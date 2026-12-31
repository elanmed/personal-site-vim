# 01: the tree walk has its own module

**What to build:** `src/server/tree.ts` holding `visit`, imported by the highlighter, the fence pass and `markdown.ts`, so that a module importing a walker is not importing a tree-sitter query. `highlights.ts` stops exporting `visit`.

**Blocked by:** None (can start immediately)

- [ ] `visit` moves to `src/server/tree.ts` with its test in `src/server/tree.test.ts`
- [ ] `markdown.ts`, `highlights.ts` and `fences.ts` import it from there
- [ ] `highlights.ts` no longer exports `visit`
- [ ] Every existing test passes with no expectation changed

## Comments
