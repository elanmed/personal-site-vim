# 06: `Ctrl-F` and `Ctrl-B` page motions

**What to build:** `Ctrl-F` and `Ctrl-B` move the Cursor a full screen of rows down and up — one viewport's worth of **ScreenRows**, by the same vertical rule as `j`/`k` (desired column honoured, clamped at the Document ends) — and the view then scrolls as little as it must to keep the Cursor's row visible. Counts repeat the move (`2Ctrl-F` is two screens).

**Blocked by:** None (can start immediately)

- [x] `Ctrl-F` moves the Cursor one viewport of rows down; `Ctrl-B` one up
- [x] The desired column is honoured and clamping at the Document ends matches `Ctrl-D`/`Ctrl-U`
- [x] The view scrolls so the Cursor's row is visible
- [x] `2Ctrl-F` moves two screens
- [x] The help dialog lists `Ctrl-F` and `Ctrl-B` in the Scroll group

## Comments

`Ctrl-F` and `Ctrl-B` are the `page-down` and `page-up` motions in `moveMdCursor`, both countable: each moves `max(1, rows)` **ScreenRows** with the same `moveVertically` rule `Ctrl-D`/`Ctrl-U` use, so the desired column is honoured and the move clamps at the Document's ends. Both are listed in the Scroll keymap group after `Ctrl-D`/`Ctrl-U`, and the homepage keymap table repeats the keymaps (§16.1), so it gained the `Ctrl-F` and `Ctrl-B` rows too, which shifted the homepage's MdRow, below-fold row and total wrapped ScreenRow counts in the e2e specs.
