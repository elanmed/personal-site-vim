# 18: `gf` navigation

Blocked by: 07

## What to build

`gf` following the link under the Cursor: an internal target navigates in the same tab, an external one opens a new tab with `noopener`, leaving the grid and Cursor untouched.

## Acceptance criteria

- [ ] `gf` on a Cell with an internal target navigates same-tab with `window.location.assign(route)` (§14.3)
- [ ] `gf` on a Cell with an external target opens a new tab with `window.open(url, "_blank", "noopener")`, leaving the grid and Cursor untouched (§14.3)
- [ ] the link is resolved from any Cell of its run (§14.1)
- [ ] a Playwright spec covers `gf` on both link kinds (§19.2)
