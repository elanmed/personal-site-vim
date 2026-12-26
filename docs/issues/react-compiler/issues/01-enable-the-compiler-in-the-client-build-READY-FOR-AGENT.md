# 01: Enable the React Compiler in the client build

Blocked by: none

## What to build

The client build compiles every client component through the React Compiler before the TS/JSX transform, and fails the build when the compiler cannot compile a component. `Grid` opts out explicitly with a `"use no memo"` directive carrying a comment that names `useVirtualizer` as the blocker, so the rest of the client compiles and the build stays green.

The compile step is a pure function of source text and filename, wrapped by a Vite plugin registered ahead of Vite's own transform, so the step is testable without running a build.

## Acceptance criteria

- [ ] the compiler runs over client `.tsx` sources before the TS/JSX transform
- [ ] compiled output reads the memo cache from `react/compiler-runtime`, which Redact's plugin already aliases to `@tanstack/redact/compiler-runtime`; no runtime-module override is configured
- [ ] the compiler panics on a component it cannot compile (`panicThreshold: "all_errors"`), so the build fails instead of skipping
- [ ] compile errors reach the console through the compiler's `logger`
- [ ] `Grid` carries `"use no memo"` with a comment naming `useVirtualizer`; every other client component compiles
- [ ] node tests pin the compile step: a compilable component's output imports `react/compiler-runtime`, and a component calling an incompatible library is rejected with the compiler's diagnostic
- [ ] `npm run build`, `npm run lint`, `npm run types` and `node --test` all pass
