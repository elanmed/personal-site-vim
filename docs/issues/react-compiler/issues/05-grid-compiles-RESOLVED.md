# 05: Grid compiles

Blocked by: 04

## What to build

With `useVirtualizer` gone, `Grid` drops its `"use no memo"` directive and compiles like every other client module. Its seven `useMemo`s (`layoutStore`, `screenCursor`, `cursorCell`, `cursorTarget`, `activeTargets`, `findHighlight`, `widths`) and three `useCallback`s (`scrollToOffset`, `endGlide`, `contextAt`) go with the directive: while `Grid` was opted out nothing inside it was memoized, so they only paid off from here on. No module in the client is exempt from the compiler.

## Acceptance criteria

- [x] `Grid` carries no `"use no memo"` directive
- [x] `Grid`'s compiled output carries a memo cache, and `useMemo` and `useCallback` are no longer imported anywhere in the client
- [x] `memo`, `useMemo` and `useCallback` appear nowhere in `src/client/`
- [x] `npm run build` passes with the panic threshold in force, and no component or hook is skipped
- [x] the Playwright specs (`npm run test:e2e`) pass unchanged

## Comments

- `scrollToOffset` in this ticket's list was already gone with `useVirtualizer` in 04; `Grid` carried two `useCallback`s (`contextAt`, `endGlide`), and both were removed along with the directive.
- Removing the memos exposed a compiler error the `"use no memo"` directive had been hiding: `createScreenLayoutStore({ mdRows, measure: () => measureGrid({ container: containerRef.current, … }) })` is rejected with `CompileError: Cannot access refs during render`, since a ref-reading closure passed to a render-time call reads refs during render. `ScreenLayoutStore.refresh` now takes the `GridMeasurement` and `createScreenLayoutStore` takes only `mdRows`; `useGridLayoutRefresh` builds the measuring closure from the three refs inside its `useLayoutEffect` and `wireGridLayoutRefresh` measures before each refresh, so `measureGrid` moved there with its §10.4 test.
- The compiler leaves `statusWidths(page.lines)`, `toScreenCursor` and `screenCellAt` unmemoized in `Grid`'s compiled output — they recompute per render (and so per scroll frame), where the old `useMemo`s cached them. Reported to the user; the spec's Testing Decisions pin behaviour, not timing.
