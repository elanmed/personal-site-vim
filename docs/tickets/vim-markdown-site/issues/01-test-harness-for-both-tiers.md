# 01: Test harness for both tiers

Status: ready-for-agent
Blocked by: none

## What to build

Both acceptance tiers wired and runnable, so every later ticket inherits a working bar: colocated `node --test` specs on Node 24 native type stripping with no new dependencies, and Playwright in Chromium driving the built, served site. A smoke spec proves the browser tier, waiting on an app-owned readiness marker rather than a sleep.

## Acceptance criteria

- [ ] `npm run test` runs colocated `*.test.ts` specs under Node 24 with no added dependencies (§19.2)
- [ ] `npm run test:e2e` builds the site, serves it, and drives Chromium against it (§19.2, §7.4)
- [ ] the client exposes an app-owned readiness marker and the smoke spec waits on it, not a sleep (§19.3)
- [ ] `npm run ci` (test, lint, types, prettier-check) is green (§18.3, §19.1)
