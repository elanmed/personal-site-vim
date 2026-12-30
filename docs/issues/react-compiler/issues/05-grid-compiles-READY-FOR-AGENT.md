# 05: Grid compiles

Blocked by: 04

## What to build

With `useVirtualizer` gone, `Grid` drops its `"use no memo"` directive and compiles like every other client module. Its seven `useMemo`s (`layoutStore`, `screenCursor`, `cursorCell`, `cursorTarget`, `activeTargets`, `findHighlight`, `widths`) and three `useCallback`s (`scrollToOffset`, `endGlide`, `contextAt`) go with the directive: while `Grid` was opted out nothing inside it was memoized, so they only paid off from here on. No module in the client is exempt from the compiler.

## Acceptance criteria

- [ ] `Grid` carries no `"use no memo"` directive
- [ ] `Grid`'s compiled output carries a memo cache, and `useMemo` and `useCallback` are no longer imported anywhere in the client
- [ ] `memo`, `useMemo` and `useCallback` appear nowhere in `src/client/`
- [ ] `npm run build` passes with the panic threshold in force, and no component or hook is skipped
- [ ] the Playwright specs (`npm run test:e2e`) pass unchanged
