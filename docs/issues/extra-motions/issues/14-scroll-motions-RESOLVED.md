# 14: `zt`/`zz`/`zb`, `z<CR>`/`z.`/`z-` and `Space`/`Backspace`

**What to build:** `zt`, `zz` and `zb` set the scroll so the Cursor's **ScreenRow** becomes the viewport's top, centre (`topScreenRow + floor(rows / 2)`) or bottom ScreenRow, the Cursor's own cell unmoved; the scroll clamps to the Document, so a row near the end may not reach the top. `z<CR>`, `z.` and `z-` scroll the same three ways and then land the Cursor on the first non-blank cell of the ScreenRow now at that position, resetting the **desired column**. None of the six takes a count, and the reveal step does nothing after them since the Cursor is already visible. `Space` and `Backspace` bind exactly as `Ctrl-F` and `Ctrl-B`. The keys join the Scroll group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [x] `zt`/`zz`/`zb` put the Cursor's ScreenRow at the viewport's top / centre / bottom, the Cursor's cell unmoved
- [x] the scroll clamps to the Document, so a row near the end may not reach the top
- [x] `z<CR>`/`z.`/`z-` scroll the same way then land the Cursor on the first non-blank cell of the ScreenRow at that position, desired column reset
- [x] `Space` and `Backspace` behave exactly as `Ctrl-F` and `Ctrl-B`
- [x] none of the six takes a count
- [x] Scroll lists `zt`, `zz`, `zb`, `z<CR>`, `z.`, `z-`, `Space`, `Backspace`

## Comments

`zt`/`zz`/`zb` are the `scroll-top`/`scroll-middle`/`scroll-bottom` motions and their landing twins `scroll-top-land`/`scroll-middle-land`/`scroll-bottom-land`: the plain three leave the MdCursor untouched, the landing three reuse `placeAtScreenRow` on the Cursor's own ScreenRow to land on its first non-blank cell and reset the desired column. None joins `COUNTED_MOTIONS`, so a count drops. Grid state emits a `scroll-to-row` effect through `scrollTopForAnchor` in geometry (clamped to `screenRowCount - rows`), and the reveal step still runs but returns null since the Cursor is already visible. `Space` and `Backspace` join the `Ctrl-F` and `Ctrl-B` keymap entries; `keyLabel` names space `Space`, `bindingFor` canonicalises `z<CR>` to `zEnter` for exact matches while prefixes stay raw so `zE` still reads as WORD-end, and `resolveFind` reads the `Space` label as a blank target. Scroll gains the six rows; the homepage table had to widen past Prettier's 80-column table threshold, so Prettier collapsed it to compact form and the e2e counts moved (homepage total rows 215 → 162, narrow cursor screenRow 42 → 39, `BELOW_FOLD_KEYMAP_ROWS` 21 → 27, last MdRow 62 → 68). Ticket 15 is still open, so `issues/` stays.
