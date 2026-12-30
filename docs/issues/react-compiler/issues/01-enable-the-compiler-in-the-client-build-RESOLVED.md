# 01: Enable the React Compiler in the client build

Blocked by: none

## What to build

The client build compiles every client component and every `use-*.ts` hook module through the React Compiler before the TS/JSX transform, and fails the build when the compiler cannot compile one. `Grid` opts out explicitly with a `"use no memo"` directive carrying a comment that names `useVirtualizer` as the blocker, so the rest of the client compiles and the build stays green.

The compile step is a pure function of source text and filename, wrapped by a Vite plugin registered ahead of Vite's own transform, so the step is testable without running a build.

## Acceptance criteria

- [ ] the compiler runs over `src/client/**/*.{ts,tsx}` before the TS/JSX transform — the seven `use-grid-*.ts` hook modules compile, not skip
- [ ] `babel-plugin-react-compiler` is a declared devDependency, recorded in `package.json` and `package-lock.json` (1.0.0 is already in `node_modules`, undeclared)
- [ ] compiled output reads the memo cache from `react/compiler-runtime`, which Redact's plugin already aliases to `@tanstack/redact/compiler-runtime`; no runtime-module override is configured
- [ ] the compiler panics on a component or hook it cannot compile (`panicThreshold: "all_errors"`), so the build fails instead of skipping
- [ ] compile errors reach the console through the compiler's `logger`
- [ ] `Grid` carries `"use no memo"` with a comment naming `useVirtualizer`; every other client component and hook compiles
- [ ] `eslint-plugin-react-hooks`' flat recommended config covers `src/client/**/*.{ts,tsx}`, so the hook modules are linted like components, and `npm run lint` passes
- [ ] node tests pin the compile step: a compilable component's output imports `react/compiler-runtime`, a `.ts` hook module compiles, and a component calling an incompatible library is rejected with the compiler's diagnostic
- [ ] `npm run build`, `npm run lint`, `npm run types` and `node --test` all pass
