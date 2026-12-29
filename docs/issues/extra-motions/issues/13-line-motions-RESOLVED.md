# 13: `+`, `-`, `Enter`, `g_` and the alias keys

**What to build:** `+` and `Enter` move the **MdCursor** one **MdRow** down and `-` one up, landing on the row's first non-blank cell by `^`'s rule (all-blank → its last cell, empty → column 0), countable, clamped at the Document ends and resetting the **desired column**. `g_` lands on the last non-blank cell of the current MdRow, falling back to its last cell when blank throughout, dropping any count. `gj`/`gk` bind as listed aliases of `j`/`k` and `g0`/`g$` as listed aliases of `0`/`$`, replacing the accidental `g`-prefix fallback with real keymap entries. The new keys join the Move and Line groups of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [x] `+` and `Enter` land on the first non-blank cell of the next MdRow, `-` on the previous, by `^`'s rule
- [x] a count repeats the step and all three clamp at the Document ends
- [x] `g_` lands on the last non-blank cell of the current MdRow, else its last cell when blank throughout, and drops a count
- [x] `gj`/`gk` and `g0`/`g$` are listed bindings aliasing `j`/`k` and `0`/`$`
- [x] Move lists `+`, `-`, `Enter`, `gj`, `gk`; Line lists `g_`, `g0`, `g$`

## Comments

`+`/`Enter` and `-` are the `row-forward` and `row-back` motions — countable, clamped at the Document ends and landing through `placeAtMdRow` so they reuse `^`'s first-non-blank rule and reset the desired column. `g_` is `row-last-non-blank`: the row's last non-blank cell, falling back to its last cell when blank throughout, absent from `COUNTED_MOTIONS` so a count drops. `gj`/`gk` and `g0`/`g$` join the `keys` arrays of `j`/`k` and `0`/`$` in `KEYMAP`, so the help dialog and homepage table list them with their originals. Move gains `+/Enter` and `-`, Line gains `g_`; the homepage table widened to fit `j/gj/ArrowDown`, shifting its later MdRows and the e2e totals.
