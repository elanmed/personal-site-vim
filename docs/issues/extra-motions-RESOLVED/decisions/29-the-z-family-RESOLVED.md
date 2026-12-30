# The `z` family and page aliases

Type: grilling Blocked by: 25

## Question

What do `zt`/`zz`/`zb`, `z<CR>`/`z.`/`z-` and `Space`/`Backspace` do?

## Answer

`zt`/`zz`/`zb` set the scroll so the Cursor's ScreenRow becomes the viewport's top, centre (`topScreenRow + floor(rows / 2)`) or bottom ScreenRow, the Cursor's own cell unmoved; the scroll clamps to the Document, so a row near the end may not reach the top. `z<CR>`/`z.`/`z-` scroll the same three ways and then land the Cursor on the first non-blank cell of the ScreenRow now at that position, resetting the **desired column**. None takes a count, and the reveal step does nothing afterwards since the Cursor is already visible.

`Space` and `Backspace` are keymap aliases of `page-down` and `page-up`, exactly `Ctrl-F` and `Ctrl-B`.

**Record**: the `z` and `Space`/`Backspace` bullets in spec §12.2 and §16.2.

