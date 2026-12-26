# 19: `gf` failure messages

Blocked by: 19, 16

## What to build

The two link failures speaking through the status row's message channel: `gf` on a Cell with no target, and an internal route that does not resolve at runtime.

## Acceptance criteria

- [ ] `gf` on a Cell with no target shows `no link under cursor` (§14.4, §13.2)
- [ ] an internal route that does not resolve at runtime shows `unknown route: /x` (§14.4, §13.2)
- [ ] a Playwright spec covers both messages (§19.2)
