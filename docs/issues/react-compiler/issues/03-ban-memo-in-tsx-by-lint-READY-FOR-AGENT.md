# 03: Ban memo in .tsx by lint

Blocked by: 02

## What to build

A `memo(...)` call in a `.tsx` file fails `npm run lint`, with a message that points at the compiler. `useMemo` and `useCallback` stay allowed.

## Acceptance criteria

- [ ] `npm run lint` fails on a `.tsx` file containing a `memo(...)` call, and the message names the compiler as the replacement
- [ ] `npm run lint` passes on the current tree
- [ ] `useMemo` and `useCallback` calls are still accepted, so `Grid`'s two `useMemo`s lint clean
