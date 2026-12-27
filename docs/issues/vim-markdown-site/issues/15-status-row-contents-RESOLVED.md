# 14: Status row contents

Blocked by: 06

## What to build

The status row beneath the grid reading `<route>  <line>:<col>  NORMAL` — the document's route and the Cursor's 1-based logical position — in the `StatusLine` group, tracking the Cursor as it moves.

## Acceptance criteria

- [x] the status row reads `<route>  <line>:<col>  NORMAL` with a 1-based logical position, in the `StatusLine` group (§13.1, §13.4)
- [x] it updates as the Cursor moves (§13.1)
- [x] a Playwright spec covers the status row (§19.2)

## Comments

- The route comes from `window.location.pathname`, percent-decoded like the server does; the row is the `[data-status]` div carrying `data-group="StatusLine"` and the `cellH` line height.
- The line is right-aligned to the document's max row digits and the column left-aligned to its max column digits, so the row does not shift.
- Playwright coverage lives in `e2e/grid.spec.ts`: exact text, palette colours, cursor tracking, and the `/long` and percent-encoded routes.
