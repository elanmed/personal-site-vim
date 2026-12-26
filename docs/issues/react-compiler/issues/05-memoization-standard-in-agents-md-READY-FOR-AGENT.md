# 05: The memoization standard in AGENTS.md

Blocked by: 01

## What to build

`AGENTS.md` gains a memoization section: the client is memoized by the React Compiler, so `memo`, `useMemo` and `useCallback` are exceptions that need a reason, and `"use no memo"` is a temporary escape hatch that must carry a comment naming its blocker.

## Acceptance criteria

- [ ] the section names the compiler as the client's memoization mechanism
- [ ] it states that `memo`, `useMemo` and `useCallback` need a reason, and that `memo` is rejected by lint
- [ ] it states that `"use no memo"` is temporary and must name its blocker in a comment
- [ ] it reads as a standard `/code-review` can enforce, with the reasoning left to `spec.md`
