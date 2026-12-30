# The client stays on TanStack Redact

The client runs on TanStack Redact, not React, and the React Compiler effort does not change that: the compiler's `react/compiler-runtime` import is aliased to `@tanstack/redact/compiler-runtime` and no component or hook in `src/client/` opts out of the compiler (see the effort's [spec](../issues/react-compiler/spec.md)). Swapping to React would simplify only Redact's compiler-runtime caveat and the documented Vite recipe, and nothing else, so the client stays put.

## Considered Options

- **Swap to React** (`react` + `react-dom`, `@vitejs/plugin-react`). The compiler would emit against the real `react/compiler-runtime` instead of Redact's, and the build would use React's documented recipe (`react()` plus `@rolldown/plugin-babel` running `reactCompilerPreset()`). Rejected: those are the only two simplifications. It does not fix the `useVirtualizer` incompatibility (the compiler flagged it whichever runtime rendered the component; the virtualizer has since gone under ticket 04's hand-rolled **Row window**); it reopens a settled runtime choice — the smaller, synchronous React-compatible runtime that the client and its Playwright suite were built on; and it puts the client's measurement, readiness-marker and scroll-geometry assumptions at risk under concurrent rendering.
- **Stay on Redact and override the compiler's runtime module.** Rejected: the compiler's custom runtime option (`donotuse_meta_internal`) is marked internal; the `react/compiler-runtime` alias is Redact's supported path.
- **Stay on Redact without the compiler.** Rejected: that leaves the hand-written memoizations the compiler switch removed, reopening the seam the lint ban exists to keep shut.

## Consequences

- Redact's compatibility doc says the memo-cache entrypoint "is implemented and aliased. This is not validation of every compiler output pattern" — its memo cache in `@tanstack/redact/compiler-runtime` is a `useMemo` call. Compiled behaviour is therefore verified by the Playwright specs rather than assumed from Redact's docs.
- No `react` or `react-dom` package is installed: components import from `@tanstack/redact`, and `.npmrc` sets `legacy-peer-deps=true` so `@tanstack/react-hotkeys`'s React peers are not auto-installed.
- The client depends on Redact rendering synchronously. Layout measurement runs in a layout effect against the rendered grid, the `data-app-ready` readiness marker the Playwright suite waits on is set there because Redact exposes no React internals to wait for, and scroll geometry and **Reflow** assume a render is reflected in the DOM by the time it returns. Concurrent rendering would turn each of those timing assumptions into something that has to be re-proved.
- The build keeps the project's own thin pre-transform compiler plugin (`panicThreshold: "all_errors"`) instead of a React plugin with fast refresh, and Redact's plugin supplies the runtime alias.

## Revisit when

- Redact stops being maintained, or one of the client's supported APIs (the DOM client, events, hooks) stops working the way the client needs.
- The client needs concurrent rendering — transitions, Suspense, streaming — that Redact does not provide.
- Redact's memo cache cannot be made to match a pattern the compiler emits that the client relies on — a compiler-runtime incompatibility rather than a Redact bug to fix.
- Another dependency or requirement forces `react`/`react-dom` into the dependency tree anyway.

