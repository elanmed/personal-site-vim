# 07: Links, `gf` and failure messages

Status: ready-for-agent
Blocked by: 06

## What to build

Link targets resolved at build time, the link run carried on every char of a link's source span, `gf` to follow one, and the failure messages for a cell with no target and an unresolvable route.

## Acceptance criteria

- [ ] build rewrites relative `.md` destinations to routes, keeps `http(s)` verbatim, gives anchor-only links no target, and fails on an internal target that does not resolve, naming the file and target (§14.2, §14.4)
- [ ] every char of a link span (`[`, label, `]`, `(`, destination, `)`) carries the resolved target, so `gf` resolves from any cell in the run (§14.1)
- [ ] `gf` navigates same-tab for internal targets and opens a new tab with `noopener` for external ones, leaving grid and Cursor untouched (§14.3)
- [ ] `gf` with no target shows `no link under cursor`; an unresolvable internal route shows `unknown route: /x` (§14.4, §13.2)
- [ ] any message replaces the status row until the next keypress, which is processed normally (§13.3)
- [ ] node tests cover link resolution and the build failure; a Playwright spec covers `gf` on both link kinds and the messages (§19.2)
