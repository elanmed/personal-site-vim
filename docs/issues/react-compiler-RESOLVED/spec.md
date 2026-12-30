# Spec: React Compiler as the client's memoization mechanism

The domain vocabulary (**ScreenRow**, **ScreenCell**, **Viewport**, **ScreenCursor**, **MdCursor**, **Desired column**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

The client hand-writes its memoization: `RowView` is wrapped in `memo`, `Grid` memoizes seven derived values with `useMemo` and two callbacks with `useCallback`, and two hooks — `useGridContext` and `useGridScroll` — each memoize a callback with `useCallback`. That is twelve manual memoizations across three files. Every one is a claim the code cannot check: if an input stops being stable the memo silently recomputes, and each dependency array drifts from what the callback actually reads.

At the same time the compiler's own lint rules (`eslint-plugin-react-hooks` 7) already run over the client, so the client is written to be compiler-safe — but only the `.tsx` half of it: the seven `use-*.ts` hook modules the effects were extracted into are linted as plain TypeScript. The compiler itself never runs. No component or hook gets automatic memoization, and `memo(RowView)` is the only thing standing between a scroll and re-rendering every visible **ScreenRow**.

## Solution

Run the React Compiler over the client at build time and treat it as the project's memoization mechanism, for components and hooks alike: a component or hook that does not change does not redo its work, without anyone writing `memo`, `useMemo` or `useCallback`. Manual memoization becomes the exception, needing a reason.

The build panics rather than skipping: a component the compiler cannot compile fails the build, so a component can never quietly lose its memoization. Where the compiler genuinely cannot work — today only `Grid`, because of `useVirtualizer` — the component opts out explicitly with a `"use no memo"` directive that names its blocker, and the blocker becomes a ticket. While `Grid` is opted out nothing inside it is memoized, so its manual memos stay until the opt-out goes; everywhere else the hand-written memos go, and a lint rule keeps them from coming back.

## User Stories

1. As a developer writing a client component or hook, I want the compiler to memoize my work, so that I never have to hand-write `memo`, `useMemo` or `useCallback` and get the dependency array right.
2. As a developer writing a client component, I want the compiler to run before the TS/JSX transform, so that it analyses the source I actually wrote.
3. As a developer, I want a component the compiler cannot compile to fail the build, so that a component never quietly stops being memoized.
4. As a developer, I want the compiler's diagnostic to name the file, the function and the reason, so that I know what to fix without guessing.
5. As a developer, I want a compiler-safe client to stay compiler-safe without extra configuration, so that Redact's runtime keeps working as the target of the memo cache.
6. As a developer, I want to see compile errors and skips while the dev server runs, so that I find out before the build.
7. As a developer whose component cannot be compiled, I want an explicit `"use no memo"` opt-out that carries a comment naming its blocker, so that the exception is legible and temporary.
8. As a developer, I want the explicit opt-out to stay opt-in per component, so that one incompatible call does not switch the compiler off for the whole client.
9. As a developer reading `Grid`, I want to know why `Grid` alone opts out, so that the directive does not read like leftover debris.
10. As a developer, I want a lint rule to reject a new `memo`, `useMemo` or `useCallback` call anywhere in the client, so that hand-written memoization cannot creep back in one file at a time.
11. As a developer, I want the hooks the compiler now compiles to be linted and banned exactly like the components, so that `.ts` is not a seam the rule leaks through.
12. As a reviewer, I want the memoization standard written in `AGENTS.md`, so that `/code-review` and future agents judge a diff against the same rule.
13. As a developer, I want the build to run as part of `npm run ci`, so that a compiler panic gates a change instead of surprising the next person to run `npm run dev`.
14. As a developer, I want `pre-push` to run exactly what `ci` runs, so that the next check added to `ci` cannot silently skip the push gate.
15. As a visitor scrolling a long document, I want the amount of work per scroll to stay what it was with `memo`, so that the compiler switch is not a regression.
16. As a developer, I want the manual row-window replacement of `@tanstack/react-virtual` kept as its own ticket, so that the compiler switch does not depend on reimplementing virtualization.
17. As a developer, I want `Grid` to compile once `useVirtualizer` is gone, so that the client has no permanently exempted component.
18. As a developer, I want the decision record to say why React was not adopted, so that the next person does not reopen the runtime question to solve a build-configuration problem.

## Implementation Decisions

1. **The compiler is the memoization mechanism, repo-wide.** `memo`, `useMemo` and `useCallback` become exceptions needing a reason. The client is already written to the compiler's rules and there are twelve hand-written memos in three files — one `memo`, seven `useMemo`s and four `useCallback`s — so a per-file opt-in would leave two competing ways to memoize for no migration saving. The hooks are covered too: the compiler compiles `use*` functions, so a `use-*.ts` module is a memoization site like any component.
2. **The build panics on a compile error** (`panicThreshold: "all_errors"`). A silent skip is the failure mode that hurts: the component stops being memoized without anything noticing. Relying on the lint rules instead would not cover this — `react-hooks/incompatible-library`, the rule that names the `useVirtualizer` case, is a warning.
3. **The compiler runs as the project's own pre-transform step in the Vite pipeline.** No React plugin is added: `@vitejs/plugin-react` brings React's fast-refresh runtime, which assumes a real React to swap modules against, and the documented Vite recipe now needs two plugins. The transform is a thin wrapper over a pure compile step (source text and filename in, compiled source out) so the step itself is testable without a build. Its include filter covers `.ts` as well as `.tsx` under `src/client/`: the `use-*.ts` hook modules are compiler inputs, and a `.tsx`-only filter would silently skip them.
4. **The compiler targets React 19.** Its default output imports the memo cache from `react/compiler-runtime`, which Redact's Vite plugin already aliases to `@tanstack/redact/compiler-runtime`. No runtime-module override is configured: the alias is the supported path, and the compiler's custom runtime option is marked internal.
5. **Redact's caveat is accepted knowingly.** Redact's compatibility doc says the memo-cache entrypoint "is implemented and aliased. This is not validation of every compiler output pattern." So enabling the compiler is a behaviour risk to verify, not a switch Redact has already verified; its runtime implementation of the memo cache is a `useMemo` call.
6. **`Grid` opts out, and the opt-out is temporary.** `useVirtualizer` is on the compiler's list of incompatible libraries: it returns functions the compiler cannot memoize safely, and the diagnostic warns against passing its values to memoized children — which is what the virtual row list does. `Grid` carries `"use no memo"` with a comment naming the blocker, and keeps its seven `useMemo`s and three `useCallback`s: nothing inside an opted-out function is memoized, so those callbacks have to stay stable by hand until the opt-out goes. Replacing the virtualizer is a separate ticket.
7. **`RowView`'s `memo` goes now**, and so does the `useCallback` in `useGridScroll`: both sit in modules the compiler compiles, so the wrappers are redundant; the row keeps being memoized by its compiled output. `useGridContext`'s `useCallback` goes too, and the hook goes with it — the compiler compiles a `use*` function only while that function calls a hook or creates JSX, so a hook whose one hook call was the `useCallback` stops being compiled once that call is gone. `contextAt` is built in `Grid` with a `useCallback` instead, and that memo goes when `Grid` compiles in ticket 05.
8. **A hand-rolled row window replaces `@tanstack/react-virtual`, later.** The virtualizer supplies a total height, the visible item window and measure/scroll-to-offset calls — the grid already computes its own top row from the scroll position — so the replacement is a pure range function plus a scroll subscription, and it takes `measure` out of `useGridReflow` and the scroll-to-offset out of the restore path. Sized as a real ticket, not a one-liner: scroll re-render batching, the pre-measurement state where cell height is zero, and a height change under a fixed scroll position all need to behave.
9. **The build joins the gate.** `npm run ci` gains the build, and `pre-push` becomes `npm run ci` so the two cannot drift. Today no script runs the build, so a compiler panic would only be met by whoever next runs the dev server.
10. **Lint bans all three, across the client.** `memo(`, `useMemo(` and `useCallback(` are always wrong in a client module now, so a deterministic check is free; it covers `src/client/**/*.{ts,tsx}` so the hook modules are covered too. A genuine exception is a lint-disable comment that names why the compiler cannot see the work.
11. **The standard lives in `AGENTS.md`**, next to the other steering rules, because that is what `/code-review` and future agents read. The reasoning stays here, not in the standard.
12. **`eslint-plugin-react-hooks` covers the client's `.ts` hooks too.** Its flat recommended config is scoped to `**/*.tsx` today, so the `use-*.ts` modules are linted as plain TypeScript even though they are now compiler inputs. The react and react-hooks configs extend to `src/client/**/*.{ts,tsx}`.
13. **The compiler package is declared.** `babel-plugin-react-compiler@1.0.0` is already sitting in `node_modules` but is not in `package.json` or `package-lock.json`; the ticket adds it as a devDependency so the build does not depend on a stray install.

## Testing Decisions

- A good test drives a public seam and asserts on observable output: compiled source text, or the rendered grid in a browser. No test asserts on the Vite config object's shape.
- The new seam is a pure compile step — source text plus filename in, compiled source out — wrapped by the Vite plugin. Node tests pin it: a compilable component's output reads its memo cache from `react/compiler-runtime`, a `.ts` hook module is compiled rather than skipped, and a component calling an incompatible library is rejected with the compiler's diagnostic. This is the highest seam available without running a real build in a test.
- Behaviour after the switch is pinned by the existing Playwright specs (`npm run test:e2e`): the grid window over the native scroll container, scroll settlement, cursor movement, reflow on resize, glide, progress bar and notice. They are the acceptance test for removing `memo` from `RowView`, for removing the hooks' `useCallback`s and for the row-window replacement.
- Node tests are colocated beside the module they pin, `describe`/`it` from `node:test`, expected values as literals.
- No performance benchmark or budget: microbenchmarks do not establish speedups, and Redact's own measurements warn against reading them as whole-app results. Behaviour, not timing, is what the specs pin.
- The lint rule is declarative configuration and is not unit-tested, matching the rest of the ESLint config.

## Out of Scope

- Swapping the runtime to React — [ADR-0001](../../adr/0001-client-stays-on-redact.md) records why the client stays on Redact.
- Compiling the server or any Node-imported module.
- Incremental or per-directory adoption modes, gating, and compiler opt-in directives.
- Re-introducing memoization the compiler cannot see. An exception is a commented lint-disable, not a policy change.

## Further Notes

- The compiler only caches the work inside a component; `memo` skips the component's render call entirely. `RowViews` receives the visible items as a fresh array each render, so `RowView` will still run on a scroll — cheaply, with its JSX cached — rather than not running at all. This is the difference to watch if scrolling ever looks slower.
- The compiler's `logger` should surface compile events in dev; a component that cannot be compiled is a code problem to fix, not a configuration knob to loosen.
- `useVirtualizer` is the only incompatibility the current client hits; the other client components and the hooks compile clean.
- The compiler memoizes a derived object only while nothing that reads it sits past a hook call: `inferReactiveScopeVariables` unions a value with every instruction that reads it while its mutable range is open, and `flattenScopesWithHooksOrUseHIR` prunes any scope whose range covers a hook. `Grid`'s `statusWidths(page.lines)`, `toScreenCursor(screenRows, { mdCursor })` and `screenCellAt(screenRows, screenCursor)` fell in that hole after ticket 05 — their readers were the `glideOverlay` object, the `GlideOverlay` element, the outer JSX and the `{ route, widths }` argument of `selectStatusText` — and recomputed on every `Grid` render, which is every scroll frame. Counted per scroll gesture on `/long` (six scroll steps, 13 renders): one call of each per render, where the pre-05 `useMemo`s ran them only when their deps changed, so the regression was real. They are memoized again with `statusWidths` and `selectStatusText` moved below the last hook call and the glide overlay reading `glide`/`layout`/`cursorCell` without an intermediate object. The one thing this does not restore is `statusWidths`' own guard: it shares a guard with `selectStatusText` (the `{ route, widths }` argument captures the widths object), so `state` is in it and the reduce reruns on a cursor move or a scroll settle — never on a scroll frame, and on the same settles `toScreenCursor`/`screenCellAt` rerun as they did with `useMemo`.

