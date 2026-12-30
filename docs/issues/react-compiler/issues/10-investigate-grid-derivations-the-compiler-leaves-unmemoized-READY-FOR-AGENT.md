# 10: Investigate the Grid derivations the compiler leaves unmemoized

Follow-up to 05.

## What to build

`Grid`'s compiled output caches `createScreenLayoutStore({ mdRows: page.lines })`, `cursorTarget`, `activeTargets`, `findHighlight`, `contextAt`, `endGlide` and `topRow`/`progress`, but not `statusWidths(page.lines)`, `toScreenCursor(screenRows, { mdCursor })` or `screenCellAt(screenRows, screenCursor)` — they stay plain expressions in the body, so they rerun on every Grid render, which is every scroll frame (`useGridRowWindow` drives a render per scrollTop change). Each of them was a `useMemo` before ticket 05, and `toScreenCursor` scans `screenRows` with `findLastIndex`.

The question is whether that is a real per-scroll regression — spec story 15 asks that the work per scroll stay what it was with `memo` — and, if it is, what source shape makes the compiler cache them. A first attempt at moving the derivations below the hooks did not help: the compiler merged them into one scope whose guards include `scrollTop`/`rowWindow`, so they invalidated with it. Find out why the compiler does not give them their own entry and whether an idiomatic shape (a child component owning the derivation, a narrower scope) does.

The spec's Testing Decisions rule out a benchmark as evidence: measure only to decide, then pin whatever lands by behaviour.

## Acceptance criteria

- [ ] the finding is recorded: which derivations are unmemoized, and the compiler rule or scope-merge that leaves them so
- [ ] a verdict on whether the per-scroll work regressed against the pre-05 `useMemo`s, and why
- [ ] if it regressed, `Grid`'s compiled output caches `statusWidths`, `toScreenCursor` and `screenCellAt` again, with no hand-written `memo`, `useMemo` or `useCallback`, and the Playwright specs still pass
- [ ] if it did not, the verdict and its evidence are written into this ticket and the tree stays as it is
