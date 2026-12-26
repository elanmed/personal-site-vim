# 15: Message channel and unknown key

Blocked by: 15

## What to build

The transient message channel: a message replaces the whole status row until the next keypress, which clears it and is then processed normally; an unmatched key reports itself there.

## Acceptance criteria

- [ ] any message replaces the status row's text until the next keypress, which clears it and is processed normally, never swallowed (§13.3)
- [ ] an unmatched key shows `unknown key: <key>` in the status row (§13.2)
- [ ] messages use the `StatusLine` group, with no separate error group (§13.4)
- [ ] a Playwright spec covers a message clearing on the next keypress (§19.2)
