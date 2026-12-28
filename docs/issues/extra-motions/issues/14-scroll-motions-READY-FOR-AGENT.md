# 14: `zt`/`zz`/`zb`, `z<CR>`/`z.`/`z-` and `Space`/`Backspace`

**What to build:** `zt`, `zz` and `zb` set the scroll so the Cursor's **ScreenRow** becomes the viewport's top, centre (`topScreenRow + floor(rows / 2)`) or bottom ScreenRow, the Cursor's own cell unmoved; the scroll clamps to the Document, so a row near the end may not reach the top. `z<CR>`, `z.` and `z-` scroll the same three ways and then land the Cursor on the first non-blank cell of the ScreenRow now at that position, resetting the **desired column**. None of the six takes a count, and the reveal step does nothing after them since the Cursor is already visible. `Space` and `Backspace` bind exactly as `Ctrl-F` and `Ctrl-B`. The keys join the Scroll group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [ ] `zt`/`zz`/`zb` put the Cursor's ScreenRow at the viewport's top / centre / bottom, the Cursor's cell unmoved
- [ ] the scroll clamps to the Document, so a row near the end may not reach the top
- [ ] `z<CR>`/`z.`/`z-` scroll the same way then land the Cursor on the first non-blank cell of the ScreenRow at that position, desired column reset
- [ ] `Space` and `Backspace` behave exactly as `Ctrl-F` and `Ctrl-B`
- [ ] none of the six takes a count
- [ ] Scroll lists `zt`, `zz`, `zb`, `z<CR>`, `z.`, `z-`, `Space`, `Backspace`
