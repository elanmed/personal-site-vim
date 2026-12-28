# 01: Link-target plumbing

Blocked by: none

## What to build

The three small server-side changes the migrated content needs: a static route for images, `linkTarget` passing a root-absolute file destination through, and `mailto:` counting as an external target (see [../spec.md](../spec.md)).

## Acceptance criteria

- [ ] a `/blog/` static `fileRoute` serves `dist/blog/*` alongside the existing `/assets/` and `/fonts/` routes
- [ ] `linkTarget` returns a `/`-prefixed destination verbatim when it names a file the build copied from `public/`
- [ ] a `/`-prefixed destination that is neither a route nor a copied file still fails the build with `unknown link target /x`
- [ ] `mailto:` destinations are kept verbatim, like `http(s)://` ones
- [ ] anchor-only destinations, relative `.md` destinations and external `http(s)` destinations behave unchanged (§14.2)
- [ ] node tests cover: a copied-file destination, an unresolved root-absolute destination, a `mailto:` destination, the static `/blog/` route
- [ ] `node --test`, `npm run lint`, `npm run types` pass
