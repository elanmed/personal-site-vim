# 28: Word classes for w, b and e

## What to build

`w`, `b` and `e` step across **Words** by vim's word classes — **keyword**, **punctuation** and blank — instead of non-blank runs, and `w` stops at each empty **MdRow** (decision 24, §12.2). The keymap descriptions and the help dialog stay as they are.

## Acceptance criteria

- [ ] a keyword is any Unicode letter or digit, or `_`; a maximal run of any other non-blank **MdCell** is one punctuation **Word**; `w`, `b` and `e` share that definition (§12.2, decision 24)
- [ ] `w` lands at column 0 of each empty **MdRow** it crosses, and the next `w` moves on to the next **Word** (§12.2)
- [ ] `e` and `b` cross an empty **MdRow** without stopping (§12.2)
- [ ] Line boundaries and blank **MdRows** stay crossed as whitespace, every motion still clamps at the **Document** ends, and the desired column rule is unchanged (§12.2)
- [ ] `node --test` covers the word motions in `src/client/cursor.test.ts`: punctuation runs, a keyword carrying no punctuation, and the empty-**MdRow** stop for `w` only (§19.2)
- [ ] the Playwright expectations that depend on the old whitespace-run rule are updated (§19.2)
