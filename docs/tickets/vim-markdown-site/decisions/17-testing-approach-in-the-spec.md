# Testing approach in the spec

Type: grilling
Status: resolved
Blocked by: 16

## Question

What does the spec say about testing?

Decide: which layers get tests in the delivered code — pure logic (char→cell, wrap, cursor and motions, link resolution), the build (tree-sitter parse, highlight groups), the client DOM (virtualizer window, cursor paint, scroll-end settlement, reflow), the server (SEO negotiation, 404s) — and where each is asserted (unit vs browser); the tooling chosen from the research ticket; whether tests are a hard requirement of the spec or guidance; the acceptance bar a test must meet; and anything explicitly out (visual regression, accessibility audits, performance benchmarks?).

## Answer

**Two mandatory tiers** (see the test-tooling research ticket):

- **`node --test`, Node 24 native type stripping, zero deps** — pure logic (char→cell, wrap, cursor/motions, link resolution), the build (tree-sitter parse, highlight group vocabulary, route table, artifacts) and the server (SEO negotiation, 404s, headers). Erasable syntax only (`tsc --noEmit` with `erasableSyntaxOnly`), `.ts` extensions on relative imports.
- **Playwright in Chromium only, against the built site** — the keymap (`h j k l w b e 0 ^ $ gg G`, Ctrl-D/U, `gf`), the virtualizer window over the native scroll container, scroll-end settlement, reflow on viewport resize, DPR change, the status Row, routes and the raw-markdown SEO responses.
- No jsdom tier: it has no layout (every size 0, no `ResizeObserver`/`document.fonts`/`scrollTo`), so geometry would be stubbed, and Redact's React Testing Library compatibility is unverified.

**Weight.** Tests are hard acceptance criteria: each spec section that defines behaviour names the test that pins it and its tier. The work is done when `node --test`, `tsc --noEmit` (with `erasableSyntaxOnly`) and the Playwright specs all pass.

**Out of scope.** Visual/screenshot regression, accessibility audits, performance benchmarks or budgets, coverage percentages, and every browser engine except Chromium.

**Layout and scripts.** `*.test.ts` colocated beside the modules it pins; Playwright specs in `e2e/*.spec.ts`. Scripts: `test` → `node --test`, `test:e2e` → `playwright test`, `types` → `tsc` (renamed from `typecheck` when the lint/TS ticket adopted lasso's script names).

**Test bar.** Every test names the spec section it pins; drives the public interface (exported function, component props, real key events), not internals; writes expected values as literals rather than recomputing them from the code under test; no large snapshots; no timing sleeps — Playwright waits on an app-owned readiness marker, since Redact exposes no React internals to wait on; deterministic across runs.
