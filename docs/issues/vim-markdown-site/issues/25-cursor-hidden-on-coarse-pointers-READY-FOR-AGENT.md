# 24: Cursor hidden on coarse pointers

Blocked by: none

## What to build

The cursor is not painted on touch-primary devices: the `Cursor` styling is gated behind `@media (pointer: fine)`, so on `pointer: coarse` the cursor's Cell keeps its own highlight group and the pulse doesn't run (§12.3, §12.4).

## Acceptance criteria

- [ ] every cell span carries its own `data-group`; the cursor is a separate marker attribute (§12.3)
- [ ] the `Cursor` styling — colours and pulse — applies only under `@media (pointer: fine)` (§12.4)
- [ ] on a coarse pointer the cursor's Cell paints with its own highlight group, with no pulse (§12.4)
- [ ] taps and keys still move the **MdCursor**, the status row still shows `line:col`, and `localStorage.cursor` still persists (§12.4)
- [ ] a Playwright context with `hasTouch: true` sees no cursor paint; the default context still paints it (§19.2)
