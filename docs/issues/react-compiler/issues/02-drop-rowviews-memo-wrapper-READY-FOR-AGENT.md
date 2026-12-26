# 02: Drop RowView's memo wrapper

Blocked by: 01

## What to build

`RowView` is memoized by its compiled output, so its manual `memo` wrapper and the `memo` import are gone. Scrolling, cursor movement and reflow paint exactly what they painted before.

## Acceptance criteria

- [ ] `RowView` is a plain component, with no `memo` wrapper, and `memo` is no longer imported by the client
- [ ] `RowView`'s compiled output carries a memo cache
- [ ] the Playwright grid, theme and smoke specs pass unchanged
