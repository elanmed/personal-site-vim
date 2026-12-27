# 18: `gf` navigation

Blocked by: 07

## What to build

`gf` following the link under the Cursor: an internal target navigates in the same tab, an external one opens a new tab with `noopener`, leaving the grid and Cursor untouched.

## Acceptance criteria

- [x] `gf` on a Cell with an internal target navigates same-tab with `window.location.assign(route)` (§14.3)
- [x] `gf` on a Cell with an external target opens a new tab with `window.open(url, "_blank", "noopener")`, leaving the grid and Cursor untouched (§14.3)
- [x] the link is resolved from any Cell of its run (§14.1)
- [x] a Playwright spec covers `gf` on both link kinds (§19.2)

## Comments

- `linkAt` (pure, `src/client/links.ts`) reads the target off the Cursor's MdCell, so `gf` resolves from any Cell of the link run; `followLink` branches on the shared `isExternalUrl` and calls `window.location.assign(route)` for internal targets or `window.open(url, "_blank", "noopener")` for external ones in `src/client/Grid.tsx`.
- Playwright coverage in `e2e/gf.spec.ts` uses `content/links.md`: same-tab navigation for the internal link and a new tab without an opener, leaving the grid and Cursor untouched, for the external link. Runtime failure messages (§14.4) remain for ticket 20.
