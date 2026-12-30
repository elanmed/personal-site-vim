# 08: The memoization standard in AGENTS.md

Blocked by: 01

## What to build

`AGENTS.md` gains a memoization section: the client is memoized by the React Compiler, components and hooks alike, so `memo`, `useMemo` and `useCallback` are rejected by lint and only come back as a commented exception, and `"use no memo"` is a temporary escape hatch that must carry a comment naming its blocker.

## Acceptance criteria

- [ ] the section names the compiler as the client's memoization mechanism, for components and for the `use-*.ts` hooks
- [ ] it states that `memo`, `useMemo` and `useCallback` are rejected by lint across `src/client/**/*.{ts,tsx}`, and that an exception is a lint-disable comment naming why the compiler cannot see the work
- [ ] it states that `"use no memo"` is temporary and must name its blocker in a comment
- [ ] it reads as a standard `/code-review` can enforce, with the reasoning left to `spec.md`
