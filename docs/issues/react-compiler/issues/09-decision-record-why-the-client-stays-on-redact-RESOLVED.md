# 09: Decision record: the client stays on Redact

Blocked by: none

## What to build

An ADR under `docs/adr/` recording why the client keeps TanStack Redact as its runtime rather than swapping to React: the compiler switch simplifies by two things only (the compiler-runtime caveat and the two-plugin recipe), it does not touch the virtualizer incompatibility, and swapping reopens a settled runtime decision while putting the measurement, readiness-marker and scroll-geometry assumptions at risk under concurrent rendering.

## Acceptance criteria

- [ ] `docs/adr/0001-<slug>.md` exists and states the decision, the alternatives considered and the consequences
- [ ] it sits inside the React Compiler effort's context — a reader deciding whether to swap runtimes finds it from `spec.md`'s Out of Scope
- [ ] it says what would have to change for the decision to be revisited
