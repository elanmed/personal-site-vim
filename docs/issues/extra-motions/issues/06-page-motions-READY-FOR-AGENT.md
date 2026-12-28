# 06: `Ctrl-F` and `Ctrl-B` page motions

**What to build:** `Ctrl-F` and `Ctrl-B` move the Cursor a full screen of rows down and up — one viewport's worth of **ScreenRows**, by the same vertical rule as `j`/`k` (desired column honoured, clamped at the Document ends) — and the view then scrolls as little as it must to keep the Cursor's row visible. Counts repeat the move (`2Ctrl-F` is two screens).

**Blocked by:** None (can start immediately)

- [ ] `Ctrl-F` moves the Cursor one viewport of rows down; `Ctrl-B` one up
- [ ] The desired column is honoured and clamping at the Document ends matches `Ctrl-D`/`Ctrl-U`
- [ ] The view scrolls so the Cursor's row is visible
- [ ] `2Ctrl-F` moves two screens
- [ ] The help dialog lists `Ctrl-F` and `Ctrl-B` in the Scroll group
