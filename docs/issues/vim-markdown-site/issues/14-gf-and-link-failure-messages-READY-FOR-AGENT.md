# 14: `gf` and link failure messages

Blocked by: 07, 12

## What to build

`gf` following the link under the Cursor, and the two link failures speaking through the status row's message channel.

- [ ] `gf` navigates same-tab for internal targets and opens a new tab with `noopener` for external ones, leaving grid and Cursor untouched (§14.3)
- [ ] `gf` with no target shows `no link under cursor`; an unresolvable internal route shows `unknown route: /x` (§14.4, §13.2)
- [ ] a Playwright spec covers `gf` on both link kinds and the messages (§19.2)
