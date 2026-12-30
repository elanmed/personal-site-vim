# 06: Ban memo, useMemo and useCallback by lint

Blocked by: 02, 03, 05

## What to build

A `memo(...)`, `useMemo(...)` or `useCallback(...)` call in any client module — `.ts` or `.tsx` — fails `npm run lint`, with a message that points at the compiler.

## Acceptance criteria

- [ ] `npm run lint` fails on each of `memo(`, `useMemo(` and `useCallback(`, in a `.tsx` component and in a `.ts` hook module, and the message names the compiler as the replacement
- [ ] `npm run lint` passes on the current tree
- [ ] the ban covers `src/client/**/*.{ts,tsx}`, so the hook modules are covered as well as the components
