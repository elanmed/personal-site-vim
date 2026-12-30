# Vim-style markdown site

## Destination

A spec precise enough for an implementation session to build the site from with no decisions left open: a markdown-backed personal site that renders each document as a grid of character cells (verbatim source chars, each carrying a highlight group), sized to the viewport, reflowed on resize, and navigated with vim normal-mode keys in the browser.

**The spec:** [spec.md](spec.md) — written from the decisions below.

## Notes

- **Deliverable is a spec**, not code: each ticket resolves a decision the spec will record.
- Consult the `grilling` and `domain-modeling` skills; research tickets use `research`.
- **Settled while charting** (the user's answers — do not re-open as tickets):
  - **Markdown scope**: core prose — headings, paragraphs, emphasis/strong, inline code, links, lists, blockquotes, fenced code blocks. Tables and footnotes are out; images and search are fog.
  - **Verbatim rendering**: every source char stays in the grid, markdown syntax glyphs included, styled by its capture; nothing is hidden.
  - **Pipeline**: the build parses `.md` with `tree-sitter-markdown` + a repo-owned `highlights.scm` into per-page `Document` JSON; the server serves the built artifacts.
  - **Runtime**: Node 24 native TypeScript (type stripping), `node:http`, no framework — not Bun, not Rails.
  - **Client stack**: React, built with Vite, running on TanStack Redact (the smaller synchronous React runtime, via the `@tanstack/redact/vite` plugin, client-only) — assumed compatible with `@tanstack/react-virtual`. No SSR: the page shell comes from Vite's `index.html`.
  - **Routing**: one file → one route (`content/about.md` → `/about`, `index.md` → `/`); file-based organisation; an `index.ts` imports the files and builds the route table.
  - **Data model**: `Char` = `{ ch, group, link? }`; a `Line` is a logical line (a paragraph folds to one, code blocks keep authored newlines); the browser wraps lines to the viewport width, so reflow is client-only.
  - **Grid**: monospace, cell size measured; `cols = floor(width / cellW)`, rows less one bottom status/message row (`path  line:col  NORMAL` + transient messages).
  - **DOM**: one `<span>` per cell in a React component tree, virtualized to the visible rows with `@tanstack/react-virtual` over a native scroll container; no `<a>` anchors — links are followed by `gf` in JS.
  - **Cursor and keys**: cursor is `(line, col)` plus a desired column; `j`/`k` move by screen row, no `gj`/`gk`; core set only — `h j k l w b e 0 ^ $ gg G`, `Ctrl-D`/`Ctrl-U`, `gf`; counts were out at charting and are back in under decision 22. Operators, visual mode, registers, text objects, insert mode are out.
  - **Theme**: two CSS-variable blocks keyed by group name (dark + light), toggled from a `<leader>` keymap; the dark palette comes from the user's nvim `colorscheme.lua`.
  - **SEO**: same-URL negotiation — raw markdown to crawler user agents and `Accept: text/markdown`, the HTML shell to everyone else.
- **Tooling**: TypeScript and lint configs are copied from lasso (`/root/.dotfiles/lasso/.local/lib/lasso`): `tsconfig.json` (strict + `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`) and `eslint.config.mjs` (`strictTypeChecked` + `stylisticTypeChecked`), Prettier with an empty `.prettierrc`.
- **Environment**: the user's nvim config is at `/root/.dotfiles/neovim/.config/nvim` (`colorscheme.lua` under `lua/feature_complete/vim_plugins/`, `mapleader` = `<Space>`). Prior art: `/root/.dotfiles/neovim/.local/lib/vim-js`, their Vimium-like extension.
- **Authoring**: source prose is one line per paragraph (Prettier `proseWrap: "never"`), so authored lines match logical lines — record this in the spec's authoring notes.

## Decisions so far

<!-- one line per closed ticket; zoom the link for the detail the ticket holds -->

- [Tree-sitter markdown in Node](decisions/01-tree-sitter-markdown-in-node-RESOLVED.md): one npm package (`@tree-sitter-grammars/tree-sitter-markdown`) ships both grammars; parse blocks, then re-parse `inline` ranges with `includedRanges` using native `tree-sitter` (N-API prebuilds); priority is repo-owned (core has none, only pattern-level `#set!`); untagged text has no named node.
- [Highlight group vocabulary](decisions/02-highlight-group-vocabulary-RESOLVED.md): 15 modern nvim-treesitter `markup.*` group names, the captures themselves with one `text` default; narrower span wins (block pass then inline), equal spans tie-break on pattern order.
- [Char to cell mapping](decisions/03-char-to-cell-mapping-RESOLVED.md): one char is one cell, no width logic; normalise line endings and expand tabs at 4-column stops before the parse; blank line is an empty `Line`, trailing spaces kept.
- [Wrapping rules and row tails](decisions/04-wrapping-rules-RESOLVED.md): rows are greedy word-wrap slices of a `Line` (break space stays as the row's last char, overlong tokens break at the edge); no prefix or indent; every row exactly `cols` cells, tail spaces in `text`.
- [Cursor position model and core motions](decisions/05-cursor-and-core-motions-RESOLVED.md): state is `{ line, col, curswant }` (logical position + desired screen column, re-applied on vertical moves, unclamped); `h`/`l` cross Row breaks and clamp at the Line's ends; `0`/`^`/`$` all target the logical Line; `w`/`b`/`e` are whitespace-run words crossing Lines; `gg`/`G` land on first non-blank; no counts in v1; `Ctrl-D`/`Ctrl-U` move `floor(rows/2)` Rows then keep the cursor visible; cursor paints via a `Cursor` highlight group.
- [Scroll offset and row virtualization](decisions/06-scroll-and-virtualization-RESOLVED.md): native scroll container owns the pixel offset; `@tanstack/react-virtual` renders a fixed-height Row window (overscan 4) in React over a `totalRows * cellH` spacer; scroll-end snaps to `topRow = round(scrollTop / cellH)` and moves the Cursor to the Cell under its screen position; zero scroll margin via `scrollToIndex(..., { align: 'auto' })`; memoised Rows re-render only the two the Cursor touched; status Row is a fixed sibling below the scroll box.
- [Reflow on resize](decisions/07-reflow-on-resize-RESOLVED.md): probe span measures `cellW`/`cellH`, re-measured on container ResizeObserver, `document.fonts.ready` and DPR change; `cols`/`rows` from the container box (`clientWidth`, status Row's `cellH` removed); re-wrap only when `cols` changes; live reflow recomputed per trigger in an external store, laid out before paint; the Cursor's `(line, col)` anchors the view and it scrolls minimally into sight.
- [Two palettes and the theme toggle](decisions/08-theme-and-toggle-RESOLVED.md): both palettes are base16 slot maps — dark = Tomorrow Night, light = Tomorrow — identical group→slot mapping (quote and `punctuation.special` stay `base03` in both); first visit follows `prefers-color-scheme`, choice persisted in `localStorage.theme`; `data-theme` set on the root before paint; `<Space>t` toggles (leader-pending, other second key cancels) with no React re-render.
- [Keybinding help dialog](decisions/18-keybinding-help-dialog-RESOLVED.md): auto-opens on first visit (flag written on first close), `?` reopens; content rendered from the keymap table (keys + description) grouped move/word/line/scroll/links/app; native `<dialog>` via `showModal()` styled from palette variables; modal (grid, scroll, toggle inert); closes on `Esc`, `?`, backdrop click.
- [Mouse interaction](decisions/19-mouse-interaction-RESOLVED.md): single left click only — on a Cell where `gf` resolves it follows the link (same rule and handler), elsewhere it moves the Cursor to that `(line, col)` and sets the desired column; filler clamps to the Row's last `Char`; status Row ignores; clears pending leader; mid-scroll clicks settle first; text selection disabled, no drag/right/middle behaviour; a Link run underlines with `cursor: pointer` when hovered or when the Cursor sits in it.
- [TypeScript and lint configuration](decisions/20-typescript-and-lint-configuration-RESOLVED.md): lasso's `tsconfig.json` and `eslint.config.mjs` copied verbatim, tsconfig gains `jsx: react-jsx`, DOM lib, `vite/client`, includes `src`/`scripts`/`e2e`; eslint block widened to `**/*.{ts,tsx}` plus `eslint-plugin-react-hooks`; scripts `lint`/`types`/`test`/`test:e2e`/`prettier-check`/`prettier-format`/`ci`; lasso's versions and pnpm/ESM, `engines.node >= 24`; `.prettierrc` `{ proseWrap: never }`.
- [Test tooling for the client stack](decisions/16-test-tooling-for-the-client-stack-RESOLVED.md): `node --test` on Node 24 native type stripping for pure logic, the build and the server; Vitest + jsdom under the `redact()` Vite plugin only for non-geometry React tests (inject a fixed rect / stub `clientWidth`/`offsetHeight`); Playwright in real Chromium for keys, scroll and reflow, since `@tanstack/react-virtual` reads `clientWidth`/`clientHeight`, `ResizeObserver`, `offsetHeight`, `scrollTop` and `scrollTo`, and jsdom reports zero sizes.
- [Testing approach in the spec](decisions/17-testing-approach-in-the-spec-RESOLVED.md): two mandatory tiers — `node --test` (pure logic, build, server) and Playwright in Chromium on the built site (keys, scroll-end, reflow, SEO); tests are hard acceptance criteria mapped section by section; no jsdom tier, no visual/a11y/perf/coverage work; colocated `*.test.ts` and `e2e/*.spec.ts`, literal expectations, no sleeps (app-owned readiness marker).

- [Statusline and messages](decisions/09-statusline-and-messages-RESOLVED.md): row reads route + logical 1-based line:col + NORMAL; failures only (`gf` no link, unknown route, unknown key) in plain lowercase replacing the whole row until the next key; `StatusLine` group for all.

- [Link model and gf](decisions/10-link-model-and-gf-RESOLVED.md): the whole link source span carries the resolved target; internal `.md` links resolve to routes and navigate same-tab via full server nav, external `http(s)` opens a new tab; anchor-only links are fog; the build fails on unresolved internal targets; runtime reports `no link under cursor` / `unknown route: /x`.

- [Content layout and route builder](decisions/11-content-layout-and-route-builder-RESOLVED.md): `content/` tree with nested dirs, `index.md` → directory route, no trailing slashes; build walks `content/` at build time, server walks `dist/` at startup (no manifest, no runtime `.md` reading); build fails on duplicate or uppercase routes and non-`.md` content files; built-in 404 page.

- [Build artifacts and client bundle](decisions/12-build-artifacts-and-client-bundle-RESOLVED.md): Vite emits `dist/index.html` + `dist/assets/`; a separate content script (run after `vite build`) writes `dist/pages/` (`.json` mirroring `content/`) and `dist/markdown/` (raw `.md` copies for SEO and the `/markdown/*` fallback), no manifest; page JSON is `{ title, description, lines }`, embedded in the shell `<head>` as `#page-data`; Redact `nano` + `memo: true`; dev loop is `vite build --watch`, content watch and `node --watch` server with manual reload.

- [Server and SEO negotiation](decisions/13-server-and-seo-negotiation-RESOLVED.md): decode pathname, 308 trailing-slash redirect (except `/`), match against `URLPattern` objects built from routes; unknown paths 404 (shell without `#page-data` for browsers, plain `not found` for markdown); raw markdown only on `Accept: text/markdown` (no UA sniffing); raw body untouched `.md`; `/markdown/*` serves `dist/markdown/` as `text/plain` for the no-JS fallback; `Vary: Accept`, `no-cache` for routes, immutable hashed assets.

- [Page head and metadata](decisions/14-page-head-and-metadata-RESOLVED.md): YAML frontmatter on every content file (`---` fences, `yaml` package, stripped before parse) with required `title` and `description` — missing/malformed fails the build, no fallbacks; metadata sits at the top level of the page artifact (`{ title, description, lines }`); head gets `<title>`, description meta, fixed `lang="en"`, standard viewport, `public/favicon.svg`, `<noscript>` redirect to `/markdown/<path>.md` (head refresh + body link).
- [Prototype: the verbatim grid at two widths](decisions/15-prototype-verbatim-grid-RESOLVED.md): `prototype/verbatim-grid.html` (every v1 construct, 80 and 40 cols, ticket 08 palette) looks beautiful — verbatim reading holds at both widths, the colour mapping reads well with no extra glyph groups, and 40-col wrapping holds cleanly.

- [Gutter outside the grid](decisions/21-gutter-outside-the-grid-RESOLVED.md): line numbers sit beside the grid, not in it; `gutterCols = digits(mdRows.length) + 1` cells from `cellW`, `cols = max(1, floor((clientWidth - gutterW) / cellW))`; 1-based **MdRow** index on its first **ScreenRow**, blank on continuations; `lineNr` = `base03`, no cursor-row emphasis; the status row spans `cols + gutterCols` from column 0.
- [Counts before motions](decisions/22-counts-RESOLVED.md): a **Count** is digits typed before a motion, at least 1 (`0` alone stays line-start); every countable motion repeats its single step count times, while `0`/`^`/`$` drop the count; `{count}gg` and `{count}G` address **MdRow** `count` (the Gutter number) on its first non-blank cell, clamping past the end; `g` stays a prefix, so the jump needs the second `g`; a stray count is dropped and the binding runs; the status row shows the pending sequence right-aligned; the help dialog gains one `[count]` row. Supersedes the no-counts line of decision 05.
- [Block on the grid font](decisions/23-block-on-the-grid-font-RESOLVED.md): `main.tsx` awaits `document.fonts.load` for both faces (400 and 700) before `createRoot(...).render`, so the probe never measures the fallback monospace and no rewrap happens; the shell `<head>` preloads both faces and keeps `font-display: block` as a guard; a failed load renders with the fallback stack rather than never; `document.fonts.ready` re-measure, ResizeObserver and DPR triggers stay.
- [Word classes for w, b and e](decisions/24-word-classes-RESOLVED.md): a **Word** is a maximal run of **MdCells** of one class — **keyword** (any Unicode letter or digit, or `_`), **punctuation** (any other non-blank char) or blank, vim's default `iskeyword`; one definition for `w`, `b` and `e`; `w` stops at each empty **MdRow** (column 0), `e`/`b` cross it. Supersedes the whitespace-run word clause of decision 05.

## Not yet specified

- **Images** — how a cell grid shows one: a keymap-into-dialog, a new tab, a placeholder cell?
- **Search** — `/pattern`, `n`/`N`, a match highlight group (user: later).
- **Page search (Command+F)** — the browser's find-in-page against the virtualized grid: native Cmd+F vs an intercepted in-page find bar; only windowed Rows are in the DOM and `user-select` is disabled, so whether to keep a hidden mirror text layer or query the `Document`.
- **Search matches and navigation** — how a match is highlighted (its own highlight group?), scrolls the virtualizer into view, and moves the `Cursor`; next/prev keys; how much it shares with `/pattern`, `n`/`N`.
- **Display-width-aware cells** — CJK, emoji, combining marks: measuring advances or a `wcwidth` table, filler cells, grapheme segmentation.
- **Code-block syntax highlighting** — tree-sitter injection + token groups (the vocabulary leaves room).
- **Beyond core keys** — operators, visual mode, registers, text objects (user: maybe later).
- **Client-side navigation / page transitions** — v1 internal links do a full server navigation; revisit a History API document swap and/or view transitions later.
- **Anchor links (`#section`)** — v1 gives them no target (`gf` → `no link under cursor`); figure out same-document fragment navigation later.
- **Deployment / hosting** — where the built site is served from, if the spec needs to say.

- **Mobile beyond the hidden cursor and the help dialog** — the cursor isn't painted on `pointer: coarse` (§12.4) and the help dialog does not auto-open there (spec §16.1); still to decide: the Gutter's width on a narrow phone and font/`cellW` sizing there.
- **Screen-reader access** — a visually hidden semantic HTML copy of the current document (real headings, paragraphs, links; grid marked aria-hidden) for assistive tech; maybe later.

## Out of scope

- **Tables and footnotes** — not in v1's markdown scope.

