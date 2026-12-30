# 03: Remove the hand-written callbacks from the hooks

Blocked by: 01

## What to build

`useGridContext` and `useGridScroll` are compiled hooks now, so the `useCallback` each wraps its returned or effect-bound function in is redundant: the compiled output caches the closure. Both `useCallback` imports and calls go, and the compiled hook keeps returning a stable `contextAt` and `publishTopRow` so `useGridScroll`'s listener effect does not resubscribe every render.

## Acceptance criteria

- [ ] `use-grid-context.ts` and `use-grid-scroll.ts` contain no `useCallback` and no `useMemo`
- [ ] both modules compile — their compiled output carries a memo cache and the compiler does not skip them
- [ ] the pure cores (`gridContext`, `gridScrollListeners`, `gridScrollPublishAndSettle`) and their node tests are unchanged and pass
- [ ] the Playwright grid, glide and progress specs pass unchanged, with the scroll listeners resubscribing no more often than before

## Comments

Removing `useGridContext`'s `useCallback` was not enough on its own: the compiler only compiles a `use*` function that calls a hook or creates JSX, so with the `useCallback` gone the module compiled to nothing — no memo cache, no log event — and `contextAt` would have been fresh on every render, resubscribing the scroll listeners. The hook was dissolved instead: the pure `gridContext` stays in `src/client/grid-context.ts` (renamed from `use-grid-context.ts`, its node tests moved with it), and `Grid` — still opted out until 05 — builds `contextAt` with a `useCallback`. A node test in `src/build/react-compiler.test.ts` pins that a `use*` function calling no hook and creating no JSX gets no memo cache and logs no compile event.
