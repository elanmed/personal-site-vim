# 06: Cursor, core motions and status row

Status: ready-for-agent
Blocked by: 05

## What to build

The Cursor and the core normal-mode keymap that moves it, the live status row, minimal scrolling to keep the Cursor on screen, and scroll-end settlement that snaps a pixel offset back to a Row and moves the Cursor to the cell under its screen position.

## Acceptance criteria

- [x] Cursor state is an **MdCursor** with logical `(mdRow, mdCol)`, a real MdCell always, its screen position derived from the wrap, and a **desired column** left unclamped and re-set by horizontal moves and jumps (§12.1)
- [x] the Cursor is stored in `localStorage` under `cursor` and restored on refresh, clamped to the Document (§12.1)
- [x] `h j k l w b e 0 ^ $ gg G` and `Ctrl-D`/`Ctrl-U` behave per spec: `j`/`k` move by Row honouring the desired column, `h`/`l` cross Row breaks and clamp at Line ends, `^` targets the logical Line's first non-blank while `0`/`$` target the current ScreenRow's first/last Cell, words are whitespace runs crossing Lines, `gg`/`G` land on first non-blank, `Ctrl-D`/`Ctrl-U` move `max(1, floor(rows / 2))` Rows; no counts (§12.2)
- [x] a matched key suppresses the browser's own binding (§12.2)
- [x] the Cursor paints with the `Cursor` group in place of the Char's group, filler included, without re-rendering whole rows, and pulses (§12.3, §11.4)
- [ ] status row reads `<route>  <line>:<col>  NORMAL` with a 1-based logical position (§13.1)
- [ ] any motion scrolls the minimum needed to keep the Cursor's Row visible (§11.4)
- [ ] scroll-end snaps to `topRow = round(scrollTop / cellH)` and moves the Cursor to the cell under its screen position; a key mid-scroll settles first (§11.3)
- [ ] an unmatched key shows `unknown key: <key>` in the status row, cleared by the next key (§13.2–13.3)
- [ ] Playwright covers the keymap, the status row and scroll-end settlement in Chromium (§19.2) — the keymap does; the status row and settlement are still open
