# 24: Cursor hidden on coarse pointers

Blocked by: none

## What to build

The cursor is not painted on touch-primary devices: the `Cursor` styling is gated behind `@media (pointer: fine)`, so on `pointer: coarse` the cursor's Cell keeps its own highlight group and the pulse doesn't run (§12.3, §12.4).

## Acceptance criteria

- [x] every cell span carries its own `data-group`; the cursor is a separate marker attribute (§12.3)
- [x] the `Cursor` styling — colours and pulse — applies only under `@media (pointer: fine)` (§12.4)
- [x] on a coarse pointer the Cursor does not exist: no marker, no cursorline, the status row shows only the route, the keymaps are disabled, `localStorage.cursor` is neither read nor written, and taps still follow links (§12.4)
- [x] a Playwright context with `hasTouch: true` sees no cursor paint; the default context still paints it (§19.2)

## Comments

- Cell spans always carry their Char's own group in `data-group`; the Cursor is marked by a separate `data-cursor` attribute on the span (`ScreenCellSpan`), and the Cursor rule resets weight and slant so a cursor on a strong or italic Cell still reads as a solid block.
- On a fine pointer the `Cursor` styling and the `cursorLine` background live inside `@media (pointer: fine)`, and the Cursor pulses on a CSS animation.
- On a coarse pointer the Cursor does not exist: no `data-cursor` or `data-cursorline` marker, no `data-cursor-row`/`data-cursor-col`/`data-cursor-ch` on the grid, the status row shows only the route (`selectStatusText`), `localStorage.cursor` is neither read nor written, and the keymaps are disabled — `Grid` attaches no keydown listener, so every key (including `t` and `?`) is inert and the help dialog never opens. Taps still follow a link Cell without moving a cursor.
- Coarse detection lives in `src/client/pointer.ts` (`isCoarsePointer` for the help dialog's auto-open, `createCoarsePointerStore` read through `useSyncExternalStore` by `Grid`). `GridState.mdCursor` is nullable: `null` means the Cursor does not exist, so press, scroll-settle, reflow, click, status text and persistence all branch on `state.mdCursor === null` with no `coarsePointer` flag in `GridContext`. A pointer flip dispatches `cursor-mode` with the restored clamped cursor from `localStorage` (fine) or `null` (coarse, closing help and clearing pending keys, message and pointer-down); persistence only fires when both cursors are non-null and changed.
- Tests: `grid-state.test.ts` covers the coarse branches of `selectStatusText`, clicks, scroll settlement and reflow; Playwright covers a `hasTouch: true` context with no cursor markers, inert keys, taps and link-following, plus the fine-pointer paint, pulse, weight/slant and cursorline tests, and the help dialog never opening on a coarse pointer.
