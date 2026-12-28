# 01: Root-absolute link destinations

Blocked by: none

## What to build

`linkTarget` in `src/server/links.ts` resolves a destination that starts with `/` as a route, so a content file can link to `/blog` and have the cells carry `link: "/blog"`, independent of the file's directory.

## Acceptance criteria

- [x] a `/`-prefixed destination present in the route table returns itself as the route, from any source directory
- [x] a `/`-prefixed destination absent from the route table throws `unknown link target /x`
- [x] external `http(s)`, anchor-only, relative `.md` and other destinations behave unchanged (§14.2)
- [x] node tests cover a resolved and an unresolved root-absolute destination
- [x] `node --test`, `npm run lint`, `npm run types` pass
