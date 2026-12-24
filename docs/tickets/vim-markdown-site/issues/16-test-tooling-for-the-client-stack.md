# Test tooling for the client stack

Type: research
Status: resolved

## Question

Which test tooling works with the client stack — Vite + React + TanStack Redact + `@tanstack/react-virtual` — and with the Node 24 native-TypeScript server?

Facts needed: which test runners fit (Vitest against the same Vite config? `node:test` with native type stripping for the server?), whether Vitest can run a React app on the **Redact** runtime and under which DOM environment (`jsdom`, `happy-dom`, or only a real browser — check Redact's own docs/compatibility notes), whether `@tanstack/react-virtual` needs real layout/scroll to be testable (does it read `getBoundingClientRect`, `offsetHeight`, ResizeObserver — i.e. does a DOM emulator suffice or is a real browser required?), the browser-level options (Playwright vs Vitest browser mode) for keyboard input, scroll, and reflow tests, and how the pure logic (char→cell, wrap, cursor/motions, link resolution) can be tested with no DOM at all.

Cite primary sources (Redact, Vite, Vitest, Playwright docs/repos).

## Answer

**Verdict.** Three tiers, split by what each one can actually observe:

- **Pure logic** (char→cell, wrap, cursor/motions, link resolution) and the **server + build pipeline**: `node:test` under Node 24's native type stripping — zero dependencies, and it exercises the real runtime constraints.
- **React component logic on the Redact runtime**: Vitest with `environment: 'jsdom'` and the `redact()` Vite plugin (this is exactly how Redact tests itself) — but with injected sizes, never real geometry.
- **Layout, scroll, keyboard, reflow**: Playwright against a real Chromium, on the built site.

jsdom is not sufficient for `@tanstack/react-virtual`, for cell measurement, or for `document.fonts`/`ResizeObserver`; Vitest browser mode is the optional middle ground, not an e2e replacement.

### Which runner fits which layer

- **Vitest reuses the Vite config you already have.** "Vitest reads your `vite.config.*` by default, so your existing Vite plugins and configuration work out-of-the-box"; requires Vite >= 6.4.0 and Node >= 22.12.0 (Node 24 fine). https://vitest.dev/guide/
- **Vitest environments** are `node` (default), `jsdom`, `happy-dom`, `edge-runtime`; "Environments exist only when running tests in Node.js. `browser` is not considered an environment in Vitest. If you wish to run part of your tests using Browser Mode, you can create a test project." https://vitest.dev/guide/environment — browser-mode projects are configured under `test.projects`. https://vitest.dev/guide/browser/
- **`node:test` runs TypeScript directly.** Type stripping is on by default since Node 23.6/22.18 and stable in 24.12 (https://nodejs.org/api/typescript.html), and `node --test` matches `**/*.test.{cts,mts,ts}` (plus `-test`, `_test`, `test-*`, `test/`) unless `--no-strip-types` is passed. https://nodejs.org/api/test.html — the test runner also ships assertions, `mock.*`, and snapshot testing.
- **Node's stripping constraints are hard limits**, and they are what a test suite should enforce: no `enum`, no runtime `namespace`, no parameter properties, no `import =`/`export =`, no `.tsx` (Node docs, "TypeScript features"); `tsconfig.json` is ignored, so no `paths` (Node docs, "Path aliases"); relative imports must carry the `.ts` extension (`import './file.ts'`), and type-only imports need the `type` keyword (Node docs, "Determining module system", "Importing types without type keyword"). Turn on `erasableSyntaxOnly` so `tsc --noEmit` catches non-erasable syntax at typecheck time (https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html).
- **Consequence for the shared pure modules**: write relative imports with `.ts` extensions so both Node (native stripping) and Vite (which resolves them) can load the same files.

### Can Vitest run a React app on the Redact runtime?

Yes — Redact's own suite is Vitest and jsdom:

- `tests/vitest.config.ts` sets `test.environment: 'jsdom'` (jsdom ^25) with `esbuild.jsxImportSource: '@tanstack/redact'` and aliases `react`, `react-dom`, `react-dom/client`, `react-dom/server`, `scheduler` onto Redact's entries. https://github.com/TanStack/redact/blob/main/tests/vitest.config.ts
- A second, separate suite runs the browser-only API under Vitest browser mode with `browser.enabled: true, provider: 'playwright'`, `name: 'chromium'`, `headless: true` (scripts/browser-api-browser.config.mjs, `pnpm test:browser:actions`). So Redact splits: jsdom for the ordinary render/state/event suite (numbers 1,859 passing tests overall), a real browser for the handful of DOM features jsdom cannot model. https://github.com/TanStack/redact/tree/main/scripts
- **The `redact()` Vite plugin is not restricted by `apply`**, and its `config()` hook aliases `react` → `@tanstack/redact` for both the `client` and `ssr` environments (explicitly not `rsc`), with a matching `resolveId` guard. https://github.com/TanStack/redact/blob/main/packages/redact/src/vite/index.ts — so under Vitest the alias is present for jsdom/node tests (which Vitest transforms in the Vite `ssr` environment) and for browser-mode tests (the `client` environment). Inference: no extra alias block needed in `vitest.config.ts`, unlike Redact's own monorepo source-config setup.
- **Redact renders synchronously**: `root.render(<App />)` is reflected in the DOM immediately, with no `act`, `waitFor`, or timer (README "synchronous rendering"; e.g. tests/basic.test.tsx asserts `container.innerHTML` right after `render`). `flushSync` is still exported from `react-dom`.
- **Do not depend on React DOM internals.** "Redact does not expose React DOM's private `__reactFiber$` or `__reactProps$` node properties"; the recommended wait is an app-owned marker set in an effect (e.g. `data-app-ready`), which Playwright can wait on (docs/compatibility.md, "Waiting for hydration in tests"). Redact ships `@tanstack/redact/dom-test-utils` (re-exporting `act`) and aliases `react-dom/test-utils`; there is no `@testing-library/react` anywhere in the Redact repo or suite, so RTL compatibility is unverified — prefer Redact's own `createRoot` + assertions, or test your own wrapper.
- **What jsdom cannot give Redact** (so keep those assertions out of the jsdom tier): jsdom has no layout engine — its README lists Layout under unimplemented parts and notes "returning zeros for many layout-related properties" (https://github.com/jsdom/jsdom/blob/main/README.md); `ResizeObserver` is absent from jsdom's interface table (https://github.com/jsdom/jsdom/blob/main/lib/jsdom/living/interfaces.js); `document.fonts` / `FontFaceSet` is absent from jsdom's Window (https://github.com/jsdom/jsdom/blob/main/lib/jsdom/browser/Window.js); `window.scrollTo` is marked not implemented; `matchMedia` does exist.

### Does `@tanstack/react-virtual` need real layout?

Yes for its real behaviour; no for its logic, if you inject measurements.

- Current graph: `@tanstack/react-virtual` 3.15.4 → `@tanstack/virtual-core` 3.22.2 (npm registry).
- What core reads: scroll-element size from **`clientWidth`/`clientHeight`** (`getRect`, packages/virtual-core/src/index.ts L89); item size from a **`ResizeObserver` entry's `borderBoxSize`** first, falling back to **`offsetWidth`/`offsetHeight`** (`measureElement`); scroll offset from **`scrollTop`/`scrollLeft`** plus `scroll` and — only if `'onscrollend' in window` — `scrollend` listeners (`observeOffset`, `supportsScrollend`); writes scroll through **`scrollElement.scrollTo({ top, behavior })`**. `getBoundingClientRect` is no longer used anywhere in virtual-core or react-virtual source (git grep), and `observeElementRect` uses `ResizeObserver` with `box: 'content-box'` when available. https://github.com/TanStack/virtual/blob/main/packages/virtual-core/src/index.ts
- TanStack Virtual documents the jsdom trap and the two ways out: "DOM test environments such as jsdom and happy-dom don't lay out the page, so every element reports a size of `0`. The virtualizer then sees a `0px` viewport and renders no items: `getVirtualItems()` returns an empty array." Fixes: pass an `observeElementRect` that reports a fixed rect, or stub `clientWidth`/`clientHeight` (and `offsetHeight` for measured items). It also pins the version history: `clientWidth`/`clientHeight` since core 3.19.6; `offsetWidth`/`offsetHeight` in 3.13.7–3.19.5; `getBoundingClientRect()` before that. https://github.com/TanStack/virtual/blob/main/docs/testing.md
- Their own suite confirms the stubs needed under jsdom: `global.ResizeObserver = resize-observer-polyfill` (packages/react-virtual/tests/test-setup.ts), `scrollHeight`/`scrollWidth` forced to `MAX_SAFE_INTEGER`, `window.scrollTo` spied (packages/react-virtual/tests/index.test.tsx); the marko adapter's setup spells out all three gaps: "requestAnimationFrame — not available in jsdom", "ResizeObserver — not available in jsdom", "Element dimensions are always 0 in jsdom (no CSS layout engine)". https://github.com/TanStack/virtual/tree/main/packages/react-virtual/tests
- The React adapter imports `flushSync` from `react-dom` and picks `useLayoutEffect` when `document` exists — both present in Redact, so nothing in the adapter needs a real browser.
- **Not testable in jsdom at all**: `scrollToIndex`'s write path (jsdom has no `Element.scrollTo` and a not-implemented `window.scrollTo`, so `element.scrollTo?.()` is a no-op), scroll events and `scrollend` (absent → core falls back to its `isScrollingResetDelay` debounce), real clamping of `scrollTop`, and row heights (all zero).
- **Also browser-only for this app's own measurements** (issue 07): a probe span's `getBoundingClientRect()`/`offsetWidth` for `cellW`/`cellH`, `document.fonts.ready`, `ResizeObserver` on the container, and DPR change.

### Vitest browser mode vs Playwright

- **Vitest browser mode** (v5.1.2): `test.browser.enabled: true`, a provider (`playwright` via `@vitest/browser-playwright`, `webdriverio`, or `preview`), and `instances: [{ browser: 'chromium' }]`; tests run inside an iframe whose viewport defaults to 414×896 (`browser.viewport`) https://vitest.dev/config/browser/viewport. Interactions are real driver events, not synthetic: `userEvent` from `vitest/browser` "implements a subset of `@testing-library/user-event` APIs using Chrome DevTools Protocol or webdriver instead of faking events", with real key state (`userEvent.keyboard('{Shift}')`), and the docs warn that pressed keys/hover state can persist between tests. Browser floor: Chrome >= 87, Firefox >= 79, Safari >= 15.4. https://vitest.dev/api/browser/interactivity https://vitest.dev/guide/browser/
- **Vitest's own caveat**: browser mode "does not completely replace standalone end-to-end test runners. It is recommended that users augment their Vitest browser experience with a standalone browser-side test runner like WebdriverIO, Cypress or Playwright", and it has "Longer Initialization". https://vitest.dev/guide/browser/why
- **Playwright** (standalone, against the built site): real keyboard via `page.keyboard.press/down/up` (dispatches real `keydown`/`keypress`/`keyup`) https://playwright.dev/docs/api/class-keyboard; resizing via `page.setViewportSize({ width, height })` (resize before navigating; it also resets screen size, so use `browser.newContext({ viewport, screen })` for finer control) https://playwright.dev/docs/api/class-page; wheel scrolling via `mouse.wheel(deltaX, deltaY)` https://playwright.dev/docs/api/class-mouse; DPR via `newContext({ deviceScaleFactor })` https://playwright.dev/docs/api/class-browsertype; async retries via `expect.poll`/`expect.toPass` https://playwright.dev/docs/test-assertions. This is the only tier that can assert 06/07 for real: windowing over the native scroll container, scroll-end snapping on `scrollend`, reflow on viewport resize, and `gf` via keyboard.
- Cost of choosing both: Vitest browser mode and standalone Playwright share the same engine, so the second is largely redundant for a hand-rolled keymap/scroll app. Prefer **Playwright** for the browser tier (it drives the built artifacts, which is what the spec cares about) and take Vitest browser mode only if you later want component-level browser tests sharing the Vite config.

### Pure logic with no DOM at all

Char→cell, wrap, cursor/motions and link resolution are plain data-in/data-out functions over the `Document` JSON — no DOM, no Vite plugins, no bundler. They run under `node --test` (Node 24, native TS) with `node:assert`, or under Vitest's `node` environment; `node:test` also runs them in the same process model as the server, so the pure-logic tier doubles as the check that these modules stay importable by the real runtime (`.ts` extensions, erasable syntax only).

### Suggested split for the spec

- **`node --test`** (no new deps): pure logic (03, 04, 05, 10), the build (01, 02, 11, 12 — tree-sitter parse, group vocabulary, route table, artifact shape), and the server (13, 14 — same-URL negotiation, raw markdown to crawler UAs and `Accept: text/markdown`, 404s, `node:http` responses). Typecheck with `tsc --noEmit` and `erasableSyntaxOnly`.
- **Vitest + jsdom** (optional, `environment: 'jsdom'`, `redact()` plugin): React-level behaviour that does not need geometry — status-row text, cursor `Cursor` group paint at a known `(line, col)`, key handler → state transitions, route table → component wiring — with the virtualizer stubbed or given `observeElementRect: (_i, cb) => cb({ width, height })` plus `clientHeight`/`offsetHeight` stubs per TanStack's testing doc. Do not assert scroll positions, snapping, wrap geometry, or font measurement here.
- **Playwright** (real Chromium, built output): the handful of end-to-end specs on the served site — `j/k/w/b/e/0/^/$/gg/G/Ctrl-D/Ctrl-U/gf` from `page.keyboard`, windowing and scroll-end settlement in the native scroll container, `page.setViewportSize` reflow (cell probe, `document.fonts.ready`, `cols` recompute), a DPR-change context, status row, and the `/about` route + SEO negotiation.

### Sources

- Vitest: https://vitest.dev/guide/ , https://vitest.dev/guide/environment , https://vitest.dev/guide/browser/ , https://vitest.dev/guide/browser/why , https://vitest.dev/api/browser/interactivity , https://vitest.dev/config/browser/viewport
- Node: https://nodejs.org/api/typescript.html , https://nodejs.org/api/test.html
- TypeScript: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html
- Redact: https://github.com/TanStack/redact (README, docs/compatibility.md, docs/DEVELOPMENT.md), tests/vitest.config.ts, tests/basic.test.tsx, scripts/browser-api-browser.config.mjs, packages/redact/src/vite/index.ts, packages/redact/src/dom/test-utils.ts
- TanStack Virtual: https://github.com/TanStack/virtual/blob/main/docs/testing.md , packages/virtual-core/src/index.ts, packages/react-virtual/src/index.tsx, packages/react-virtual/tests/test-setup.ts, packages/marko-virtual/tests/setup.ts
- jsdom: https://github.com/jsdom/jsdom/blob/main/README.md , lib/jsdom/living/interfaces.js, lib/jsdom/browser/Window.js
- Playwright: https://playwright.dev/docs/api/class-keyboard , https://playwright.dev/docs/api/class-page , https://playwright.dev/docs/api/class-mouse , https://playwright.dev/docs/api/class-browsertype , https://playwright.dev/docs/test-assertions
