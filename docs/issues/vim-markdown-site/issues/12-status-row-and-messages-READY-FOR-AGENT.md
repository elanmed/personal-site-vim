# 12: Status row and transient messages

Blocked by: 06

## What to build

The status row beneath the grid showing the route, the Cursor's 1-based logical position and the mode, plus the transient message channel: a message replaces the whole row until the next keypress, which is then processed normally, and an unmatched key reports itself there.

- [ ] the status row reads `<route>  <line>:<col>  NORMAL` with a 1-based logical position, in the `StatusLine` group (§13.1, §13.4)
- [ ] any message replaces the status row until the next keypress, which clears it and is processed normally (§13.3)
- [ ] an unmatched key shows `unknown key: <key>` in the status row (§13.2)
- [ ] Playwright covers the status row and the message clearing (§19.2)
