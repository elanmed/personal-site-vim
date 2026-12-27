# 19: `gf` failure messages

Blocked by: 19, 16

## What to build

The link failure speaking through the status row's message channel: `gf` on a Cell with no target.

## Acceptance criteria

- [x] `gf` on a Cell with no target shows `no link under cursor` (§14.4, §13.2)
- [x] a Playwright spec covers the message (§19.2)

## Comments

- `followLink` (`src/client/links.ts`) takes the target under the Cursor: `undefined` returns `no link under cursor`; an external target opens a new tab; an internal one navigates the same tab. Grid sets the message on a non-null result.
- The runtime `unknown route: /x` check was dropped: the build already refuses unresolved internal links, so an unknown target cannot occur in a built site, and detecting it client-side would need a server probe or a client route table — both out of scope. Spec §13.2 and §14.4 no longer list the message.
- Node tests in `src/client/links.test.ts`; Playwright spec in `e2e/gf.spec.ts`.
