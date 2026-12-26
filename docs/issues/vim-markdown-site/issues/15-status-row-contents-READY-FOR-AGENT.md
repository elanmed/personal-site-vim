# 14: Status row contents

Blocked by: 06

## What to build

The status row beneath the grid reading `<route>  <line>:<col>  NORMAL` — the document's route and the Cursor's 1-based logical position — in the `StatusLine` group, tracking the Cursor as it moves.

## Acceptance criteria

- [ ] the status row reads `<route>  <line>:<col>  NORMAL` with a 1-based logical position, in the `StatusLine` group (§13.1, §13.4)
- [ ] it updates as the Cursor moves (§13.1)
- [ ] a Playwright spec covers the status row (§19.2)
