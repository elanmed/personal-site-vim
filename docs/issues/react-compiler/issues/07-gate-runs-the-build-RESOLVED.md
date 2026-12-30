# 07: The gate runs the build

Blocked by: 01

## What to build

`npm run ci` runs the build after the existing checks, and `npm run pre-push` is `npm run ci`, so the hook, `ci` and any future check share one definition. A compiler panic now fails the gate instead of surprising the next person to run the dev server.

## Acceptance criteria

- [x] `npm run ci` runs tests, lint, types, prettier-check, cloc, then the build
- [x] the `pre-push` script is `npm run ci`; the git hook itself (`scripts/pre-push`) is unchanged and still fires for `master`
- [x] a failing client build fails `npm run ci`
