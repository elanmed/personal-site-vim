# Spec: vim-style markdown personal site

A markdown-backed personal site. Each document renders as a grid of character cells — verbatim source characters, each painted with one highlight group — sized to the viewport, reflowed on resize, and navigated with vim normal-mode keys in the browser.

The domain vocabulary (**Document**, **Line**, **Char**, **Highlight group**, **Cell**, **Row**, **Cursor**, **Desired column**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

Every decision that shaped this spec is recorded in [map.md](map.md) and its `decisions/`. Every section below names the tests that pin it (§19).

---

## 1. System shape

Three artefacts joined by the file system, no database, no server framework, no SSR:

1. **Content build** (`scripts/build.ts`, Node 24 native TypeScript) walks `content/`, parses each `.md` with tree-sitter into a **Document**, and writes it into `dist/`.
2. **Client build** (Vite) bundles the client, authored against Redact's React-compatible API, into `dist/index.html` + `dist/assets/`.
3. **Server** (`src/server/server.ts`, `node:http`) serves `dist/` and decides per request whether a route answers with the HTML shell or raw markdown.

The client receives its page data embedded in the HTML shell (`#page-data`), parses it synchronously at boot, and keeps everything else in memory. There is no runtime markdown parsing, no client-side fetch of page JSON, and no client route table.

```
content/**/*.md ──► scripts/build.ts ──► dist/pages/**/*.json, dist/markdown/**/*.md
vite build      ──► dist/index.html, dist/assets/
src/server/     ──► serves dist/, negotiates HTML shell vs raw markdown
browser         ──► shell + #page-data ──► the grid
```

---

## 2. Repository layout

```
content/            authored markdown (source of truth)
  index.md          → /
  blog/post.md      → /blog/post
public/fonts/       Comic Mono (ComicMono.ttf, ComicMono-Bold.ttf)
public/favicon.svg
scripts/build.ts    content build: parse + write dist/pages, dist/markdown
scripts/prettier.sh
src/server/         node side: node:http server, content build, shell, routing, fs deps
src/client/         browser side: main.tsx (createRoot), App.tsx, components
src/shared/         pure logic both tiers import: types, zod schemas, helpers
e2e/*.spec.ts       Playwright specs
docs/issues/vim-markdown-site/   this spec, the map, the decision tickets
prototype/verbatim-grid.html      throwaway prototype (record, not built)
```

Pure modules that run in both the browser and Node (`Char`/`Line`/`Document` types, wrap, cursor, link resolution) are imported with explicit `.ts` extensions so Node 24's native type stripping and Vite can both load them (§18.2).

---

## 3. Content authoring and frontmatter

### 3.1 Frontmatter

Every `content/**/*.md` starts with `---` on line 1, a YAML block, and a closing `---` line. The block is parsed with the `yaml` package, validated against the zod schema in `src/shared/schema.ts` (the same schemas type `Char`, `Line` and `Page` and validate page artifacts on load), and stripped through the closing line **before** the markdown parse; a single blank line directly after the closing fence (Prettier's separator) is dropped too.

- Required keys: `description` and `title`, both non-empty strings.
- Unknown keys are ignored.
- Missing, empty, wrong-typed, or malformed YAML fails the build with a non-zero exit and an error naming the file. No content-derived or route-path fallbacks.

### 3.2 Markdown scope (v1)

In: ATX and setext headings (levels 1–6), paragraphs, emphasis, strong, inline code, inline links `[label](dest)`, bullet and ordered lists, blockquotes, fenced code blocks, thematic breaks.

Out: tables, footnotes, strikethrough, images, raw HTML, reference links, autolinks, entity and numeric character references. Out-of-scope nodes get no capture and render plain (`text`), their source characters included (§4.4).

### 3.3 Authoring convention

Source prose is **one line per paragraph** (`.prettierrc` sets `proseWrap: "never"`), so authored lines match logical **Lines**. A paragraph that is nevertheless hard-wrapped folds into a single **Line** (§5.1).

### 3.4 Source rules (before the parse)

Applied to the source text after the frontmatter is stripped, before tree-sitter runs, so tree-sitter offsets, highlight spans and **Cells** all agree:

- No tabs: prettier writes spaces (`.prettierrc` sets `useTabs: false`), and the content build fails naming the file and line if a tab survives — prettier leaves tabs alone inside fenced code blocks and inline code — so tree-sitter only ever sees spaces.
- A blank source line becomes an empty **Line** (`[]`).
- A whitespace-only line keeps its spaces as `text` chars; trailing spaces are kept as `text` chars.

The version of the file served for SEO (§8.3) is the untouched original, not the normalised text.

---

## 4. Parsing and highlighting

### 4.1 Packages and binding

- Grammar: `@tree-sitter-grammars/tree-sitter-markdown@0.3.2` — one package shipping both the block grammar (`language`) and the inline grammar (`inline.language`).
- Binding: native `tree-sitter@0.21.1` (CJS, N-API prebuilds; no compilation on Node 24). **Not** `web-tree-sitter` — the grammar publishes no WASM prebuild.
- Install note: `.npmrc` sets `legacy-peer-deps=true` so npm does not auto-install `react`/`react-dom` as peers of `@tanstack/react-virtual` — the client runs on Redact. Targets macOS and Linux only: prebuilds exist for darwin-arm64/x64 and linux-x64; there is no linux-arm64 prebuild, and Windows is not a target.

### 4.2 Two-pass parse

1. Parse the normalised text with the block grammar.
2. Collect every `inline` node in the block tree, compute `includedRanges` = that node's range **minus its named children** (`block_continuation` — the `> ` and list-indent continuation markers), and re-parse the same text with the inline grammar over those ranges (`Parser.parse(input, undefined, { includedRanges })`).
3. Highlight both trees with the repo-owned queries (§4.3) and paint into one grid of source characters (§4.5).

### 4.3 Queries

Two repo-owned query files, one per grammar (`highlights.scm` for block, one for inline), adapted from nvim-treesitter's markup queries. Capture names **are** the group names — no alias layer, modern `markup.*` dialect.

The JS binding gives `query.matches(root)` → `{ pattern, captures: [{ name, node }], setProperties? }`; captures carry no index and matches are **not** document-ordered, so the paint order is owned by this repo (§4.5).

### 4.4 Highlight group vocabulary (15 groups)

- `text` — the default for every char no capture claims: paragraph prose, spaces, blank lines, escapes, hard line breaks, and out-of-scope nodes.
- `markup.heading.1` … `markup.heading.6` — heading content; the level rides in the capture name (`(atx_heading (atx_h1_marker) (inline) @markup.heading.1)`; setext through `(setext_heading (paragraph (inline) @markup.heading.1))`).
- `punctuation.special` — heading `#` markers, setext `===`/`---` underlines, thematic-break `---`, container indentation (`block_continuation` that is not a `>`).
- `markup.quote` — `>` quote markers.
- `markup.list` — list markers (`-`, `*`, `+`, `1.`, `1)`).
- `punctuation.delimiter` — emphasis `*`/`_` delimiters, code-span backticks, link `[ ] ( )` brackets, link-title quotes, code-fence fences (three backticks, `~~~`), autolink `< >`.
- `markup.strong` — bold text, and a link label inside bold: the narrow-span rule of §4.5 would hand it to `markup.link.label`, so the inline query captures it after the link rules and the equal-span tie-break gives it `markup.strong`.
- `markup.italic` — italic text.
- `markup.raw` — inline code content, fenced code content, and the fence info string.
- `markup.link.label` — link label text.
- `markup.link.url` — link destination and autolink URLs.

### 4.5 Paint rule (overlapping captures)

One char carries **one** group; attributes never combine (`***x***` resolves to the innermost capture).

Order of writes, last write wins:

1. Block pass, then inline pass.
2. Within a pass, largest span first, smallest last — so inner markup beats outer context without any rank table.
3. Equal spans tie-break by the **later pattern** in the `.scm` file, never by engine return order.

Any char still unpainted after both passes gets `text`.

---

## 5. Data shapes

### 5.1 Document

```ts
type GroupName =
  | "text"
  | `markup.heading.${1 | 2 | 3 | 4 | 5 | 6}`
  | "markup.strong"
  | "markup.italic"
  | "markup.raw"
  | "markup.link.label"
  | "markup.link.url"
  | "markup.quote"
  | "markup.list"
  | "punctuation.special"
  | "punctuation.delimiter"
  | "Cursor"
  | "StatusLine";

interface Char {
  ch: string; // exactly one character
  group: GroupName; // one highlight group
  link?: string; // resolved target; the key is omitted when there is none
}

type Line = Char[]; // a logical line

interface Document {
  lines: Line[];
}
```

- One **Char** is one **Cell**, always: no width logic anywhere, so wrap and cursor arithmetic count chars. A wide char (CJK, emoji) or a zero-width combining mark misaligns its row; display-width-aware cells are deferred (§20).
- A paragraph folds to one **Line** (its source lines joined; with §3.3 authoring this is a no-op).
- A code block keeps its authored newlines: one **Line** per source line.
- An empty source line is `[]`.

### 5.2 Page artifact

```ts
interface Page {
  title: string; // from frontmatter
  description: string; // from frontmatter
  lines: Line[]; // the Document's lines, top-level (no wrapper object)
}
```

Written to `dist/pages/**.json` and embedded verbatim in the shell `<head>` as

```html
<script type="application/json" id="page-data">
  {…}
</script>
```

with `<` escaped as `\u003c`. The client parses it synchronously at boot. Nothing else is fetched.

---

## 6. Routes

### 6.1 Route function

Markdown lives in `content/`, nested directories allowed. Routes are lowercase ASCII, no trailing slashes:

- `content/index.md` → `/`
- `content/about.md` → `/about`
- `content/blog/index.md` → `/blog`
- `content/blog/post.md` → `/blog/post`

### 6.2 Route tables

- The **build** walks `content/` at build time. No static import list, no `import.meta.glob`, no manifest artifact.
- The **server** derives its own table by walking `dist/` at startup. No runtime reading of `content/`.

### 6.3 Validation (build fails, non-zero exit, naming the offending files)

- Two content files mapping to the same route (`about.md` and `about/index.md`).
- Any uppercase letter in a content path segment.
- Any non-`.md` file inside `content/` (static assets live in `public/`).
- Any internal link target that does not resolve to a route (§14.4).

### 6.4 404

A built-in default page rendered by the app shell. There is no `content/404.md` convention. The 404 HTTP status and negotiation are §8.2.

---

## 7. Build outputs

### 7.1 Command order

```
npm run build  =  vite build   then   node scripts/build.ts
```

Vite runs first so its empty-outDir clean cannot wipe the content build's output.

### 7.2 What lands in `dist/`

- `dist/index.html` and `dist/assets/*` — from Vite; public assets (`public/fonts/*`, `public/favicon.svg`) copied alongside.
- `dist/pages/**/*.json` — one Page per route, mirroring `content/`: `index.json` → `/`, `about.json` → `/about`, `blog/index.json` → `/blog`.
- `dist/markdown/**/*.md` — raw copies of the source files, same mirroring, for SEO responses and the no-JS fallback.

No manifest; the server walks `dist/`.

### 7.3 Client bundle

Vite + **TanStack Redact** via `@tanstack/redact/vite` with `preset: "nano"` and `features: { memo: true }` (`memo` serves the memoised Rows of §11.4). No `react` or `react-dom` package is installed: components import from `@tanstack/redact`, the client root from `@tanstack/redact/dom-client`, the HTML shell from `@tanstack/redact/server`. Client-only — no SSR: the shell is Vite's `index.html`.

### 7.4 Dev loop

No Vite dev server in v1. `npm run dev` (`scripts/dev.ts`) builds the content once, then runs three watchers alongside:

```
vite build --watch --emptyOutDir false
node --watch-path=content scripts/build.ts
node --watch-path=dist --watch-path=src/server src/server/server.ts
```

Vite's empty-outDir clean is off so a client rebuild does not wipe `dist/pages` and `dist/markdown`; the server watches `dist/`, so a content rebuild restarts it.

Browser reload is manual.

---

## 8. Server

`node:http`, no framework, listens on port 3000. Serves `dist/` read-only.

### 8.1 Path matching

1. Take `new URL(request.url, base).pathname`; percent-decode it.
2. A trailing slash on any path except `/` gets a `308` redirect to the slashless form.
3. Match the decoded pathname against `URLPattern` objects built from the route table (`new URLPattern({ pathname: route })`); exact match, query string ignored.
4. Anything else — and anything not matching the route table — is unknown (§8.2).

### 8.2 Unknown paths

HTTP `404` either way:

- browser: the app shell **without** `#page-data`, so the built-in not-found page renders;
- `text/markdown` negotiated: plain text `not found`.

Never markdown content.

### 8.3 Negotiation

- A known route answers with raw markdown **only** when the `Accept` header lists `text/markdown` with `q > 0`. No user-agent sniffing; everyone else gets the HTML shell.
- The raw body is the untouched source `.md` file, byte for byte.
- `/markdown/*` serves the matching file from `dist/markdown/` (e.g. `/markdown/about.md`, `/markdown/index.md` for `/`) as `text/plain; charset=utf-8` so browsers display it, with `Cache-Control: no-cache`. Missing files follow the §8.2 404 rule.

### 8.4 Headers

- HTML route: `text/html; charset=utf-8`, `Cache-Control: no-cache`, `Vary: Accept`.
- Markdown route: `text/markdown; charset=utf-8`, `Cache-Control: no-cache`, `Vary: Accept`.
- `/markdown/*`: `text/plain; charset=utf-8`, `Cache-Control: no-cache`.
- `/assets/*` (hashed): `Cache-Control: public, max-age=31536000, immutable`; type per extension.

---

## 9. Page shell and head

Vite's `index.html` is the shell; the server fills it per route from the Page artifact:

- `<title>` from `title`.
- `<meta name="description" content="…">` from `description`.
- `<html lang="en">` — fixed.
- `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- `<link rel="icon" href="/favicon.svg">` — static `public/favicon.svg`.
- The `#page-data` script (§5.2) — absent on 404.
- An inline `<script>` in `<head>`, before paint, that sets `data-theme` on the root from `localStorage.theme` or `prefers-color-scheme` (§15.4).
- A JS-disabled fallback: a `<noscript>` in the head carrying `<meta http-equiv="refresh" content="0; url=/markdown/<path>.md">` (the route's `/markdown/` URL, mirroring `content/`), plus a body `<noscript>` link to the same URL as a no-refresh fallback. No "JavaScript is required" message.

The grid font is Comic Mono (`public/fonts/ComicMono.ttf`, `ComicMono-Bold.ttf`), declared `@font-face` in the shell with `font-display: block`, preloaded from the `<head>` (`<link rel="preload" as="font" type="font/ttf" crossorigin>` for both faces), family stack `"Comic Mono", monospace`. The client blocks its first layout on the font: `main.tsx` awaits `document.fonts.load` for the 400 and 700 faces before `createRoot(...).render(...)`, and on a failed load renders with the fallback stack instead.

---

## 10. Geometry, wrapping and reflow

### 10.1 Measurement

A hidden probe span in the grid's monospace font is measured once with `getBoundingClientRect()` for `cellW` and `cellH` — only after the grid font's faces have loaded (§9), so the first measurement is never taken against the fallback monospace. It is re-measured — and geometry recomputed — on three triggers:

- a `ResizeObserver` on the grid container,
- `document.fonts.ready`,
- a DPR-change listener.

Sizes come from the container's own box, never the viewport:

```
gutterCols = digits(mdRows.length) + 3                  // the Gutter (§10.6)
gutterW = gutterCols * cellW
cols = max(1, floor((clientWidth - gutterW) / cellW))   // scrollbar excluded; the text grid only
rows = floor((containerHeight - cellH) / cellH)         // the status Row holds its own cellH
```

- `cols` is the text grid's width and excludes the **Gutter**; the status row lays out over the full `cols + gutterCols` (§13.1).
- The `max(1, …)` clamp keeps `wrap` (§10.2) terminating when the window is narrower than the Gutter plus one cell.
- The container's 8px top padding above the scroll box holds the **Progress bar**'s 3px hairline, laid over it so the grid's first Row does not move (§11.5).

### 10.2 Wrapping (pure function, §19 node tier)

Rows are greedy, prefix-free slices of a **Line**'s chars. `Line` carries no kind, so prose and code wrap identically.

```
wrap(line, cols) -> Row[]        // Row = { lineIndex, startCol, cells: Cell[cols], length }
  if line is empty: return [one Row of cols " " cells, length 0]
  i = 0
  while i < line.length:
    if line.length - i <= cols:            // remainder fits → last Row
      push pad(line.slice(i), cols)
      break
    chunk = line.slice(i, i + cols)        // exactly cols chars
    ws = last index in chunk with a whitespace char
    if ws exists:
      push pad(line.slice(i, i + ws + 1), cols)   // the space is the Row's last real Cell
      i += ws + 1
    else:
      push chunk                                  // a token longer than cols breaks at the edge
      i += cols
```

- Wrapped rows lose no chars: the break space stays as the row's final **Cell**.
- No continuation prefix or indent — row two starts at column 0 with the next chunk (the `> ` and `- ` glyphs are already chars in the **Line**).
- Every **Row** is exactly `cols` Cells: unused tail cells are `{ ch: " ", group: "text" }`.
- An empty **Line** is one blank Row of `cols` spaces.
- `totalRows` = sum of Rows per **Line**.
- `cols` is the text grid's width and already excludes the **Gutter** (§10.6).

### 10.3 What a geometry change recomputes

- `cols` and `rows` always.
- `gutterCols`/`gutterW` always, from the **Document**'s **MdRow** count and `cellW`; when `gutterW` changes, `cols` changes with it and the wrap follows.
- The wrap of every **Line**, `totalRows` and all Row indices **only when `cols` changed**.
- A `rows`-only change resizes the window and re-anchors the **Cursor** (§10.5).
- A `cellW`/`cellH` change with `cols` unchanged updates the CSS cell size and the pixel heights (`rows * cellH`, `totalRows * cellH`) without re-wrapping.
- A change that recomputes an identical geometry is a no-op: no wrap, no resize, no anchor.

### 10.4 Timing

Live reflow: every trigger re-measures and recomputes directly — the ResizeObserver already fires at most once per frame — so the grid tracks the window edge during a drag. The layout state lives in an external store read through `useSyncExternalStore`: the first measure runs in `useLayoutEffect` and publishes render synchronously, so re-wrapped Rows render before paint.

### 10.5 Anchor

The first layout anchors the **Cursor** too, so a load — a reload or a route change — opens with the restored **MdCursor**'s **ScreenRow** revealed (§12.1): the same anchor a reflow does, **desired column** included. A reload of the same **Route** opens at the **Viewport**'s stored top **ScreenRow** instead of the top of the **Document**, and the reveal then pulls it only as far as the restored **Cursor** needs (§12.1). Every later geometry change anchors it: it keeps its logical `(line, col)`, its **desired column** becomes its new screen column, and the view then scrolls the minimum to keep the Cursor's new **Row** visible — §11.4's reveal, on the Row boundary and after the virtualizer's `count` is updated, so the scroll-end snap leaves the position alone (not `scrollToIndex`'s `align: "auto"`, whose cached scroll rect is stale until the scroll container's own resize is observed). A mid-Row offset snaps first (§11.3). Nothing else about the scroll position is preserved.

### 10.6 Gutter

The **Gutter** is the column of line numbers beside the text grid. It is outside the **ScreenRow** model: made of no **ScreenCells**, never entered by the **ScreenCursor** (§12.1), carrying no highlight group.

- `gutterCols = digits(mdRows.length) + 3`: one padding cell, the number right-aligned in the digit width, one blank cell separating it from the grid, then one cell of the body background between the **Gutter** and the grid. Fixed for the whole **Document** — it does not shrink as you scroll.
- The padding cell and the separator cell sit in the **Gutter**'s `lineNr` background, so the grey band reads as one column and stops one cell short of the grid.
- An **MdRow**'s 1-based index sits on its first **ScreenRow**; its continuation **ScreenRows** are blank. Every **MdRow** consumes a number, blank rows included; frontmatter is stripped before the parse (§3.4), so numbering starts at the first body row.
- One muted palette colour (`lineNr`, §15.2) for every number; no cursor-row emphasis.
- Each virtual **Row** renders its Gutter cell (number or blank) beside its **Cells**, so numbers scroll with the rows they label.
- A click in the Gutter does nothing (§17).
- The status row is not indented by the Gutter: it spans `cols + gutterCols` from column 0 (§13.1).

---

## 11. Grid rendering and scrolling

### 11.1 DOM

- One `<span>` per **Cell** in a React component tree: `cols * rows` visible cells plus the window's overscan.
- Each **Row** also renders its **Gutter** cell beside its **Cells** — the number or a blank — styled with `lineNr`, outside the Cell tree (§10.6).
- Monospace, `white-space: pre`, `user-select: none` on the grid.
- No `<a>` anchors anywhere — links are followed by `gf` (§14).

### 11.2 Scroll container and virtualization

- The grid body is a native scroll container (`overflow-y: auto`) that owns the pixel offset.
- `@tanstack/react-virtual`: `count: totalRows`, fixed `estimateSize: () => cellH`, overscan 4 Rows either side, items positioned by `translateY` from the virtualizer's `start`, spacer at `getTotalSize()` so scroll height is `totalRows * cellH`.
- During a scroll `scrollTop` is an arbitrary pixel offset; `topRow` is the integer Row index the app derives from it.
- The **status Row** is a fixed sibling **below** the scroll container: not virtualized, never scrolls, the scrollbar stops at it. The scroll box is exactly `rows * cellH`.
- The mouse wheel and trackpad work natively (the container scrolls) and settle through the same scroll-end rule.
- The grid states its scroll and layout state on the `data-grid-scroll` element — the **Viewport**'s `data-top-row` and `data-visible-rows`, the total Row count as `data-total-rows`, and the column count as `data-cols` — so the Playwright specs assert on Rows instead of pixels (§19.3).

### 11.3 Scroll-end settlement

On the container's `scrollend` event (with a ~120 ms idle debounce as a fallback):

1. `topRow = round(scrollTop / cellH)`; if `scrollTop` drifted from `topRow * cellH`, `scrollTo({ top: topRow * cellH, behavior: "smooth" })` so it eases back rather than jumping — the browser's smooth scroll yields to a wheel, a touch or another scroll, and under `prefers-reduced-motion: reduce` the offset is written back directly.
2. If the **Cursor**'s **ScreenRow** is still visible, leave it where it is; otherwise move it to the nearest visible **ScreenRow** — the top Row when it is above the viewport, the bottom Row when it is below — landing at the **desired column** (the `j`/`k` rule).
3. The **Viewport**'s top **ScreenRow** is persisted for its **Route** (§12.1).

Mid-scroll the Cursor stays where it logically is (off-screen if it is). A key pressed mid-scroll settles first, then the motion applies.

### 11.4 Key motions and re-render

- Zero scroll margin: after any motion, the viewport scrolls the minimum needed to keep the Cursor's Row visible (`revealViewport`, written through the virtualizer's `scrollToOffset` — not `scrollToIndex`'s `align: "auto"`, which trusts the virtualizer's cached scroll offset and so mis-scrolls mid-scroll), so `j` at the bottom Row scrolls by one Row.
- One grid component owns all state (Document, Cursor, desired column, geometry) and maps `virtualItems` to memoised `Row` components taking `cursorCol`; a cursor move re-renders only the two affected Rows.
- Cells are plain spans written from the `Char`s — no direct DOM writes, no mutable store.

### 11.5 Progress bar

A yellow **Progress bar** is a 3px hairline laid in the container's top padding — full container width, above the scroll box, so the grid's first Row does not move (§10.1).

- It shows the scroll fraction of the current **Document**: `topRow / (screenRows.length − rows)`, clamped to 0–1 — 0 at the top, 1 at the last screen. Not the **MdCursor**'s position and not a high-water mark: it follows wheel and touch scrolling as well as keys, and stores nothing.
- Hidden when the **ScreenRows** fit the **Viewport** (`screenRows.length <= rows`); otherwise drawn on every **Route** and every pointer type.
- Painted with `transform: scaleX(fraction)` (`transform-origin: left`) and a ~150 ms ease-out transition the browser interpolates; an `@media (prefers-reduced-motion: reduce)` rule drops the transition (the **Glide** drops its own in script) (§12.3).
- The fill takes the `progress` palette slot (§15.2); there is no track — the unfilled strip stays `text-bg`.
- The strip carries `data-progress` and the fill `data-progress-fill`, so the Playwright specs read the bar's geometry and paint (§19.3).

---

## 12. Cursor and motions

### 12.1 State

```ts
interface MdCursor {
  mdRow: number; // logical MdRow index
  mdCol: number; // MdCell index in that MdRow — always a real MdCell, never past the end
  desiredColumn: number; // desired screen column (0-based), unclamped
}
```

- An empty **Line** puts the Cursor at `col: 0` on its blank Row.
- Screen position (which **Row** of the Line, which cell in the Row) is derived from the current wrap and never stored.
- the **desired column** is kept **unclamped** — a move that clamps it does not overwrite it — and re-applied on the next vertical move. Every horizontal move, every jump, every reflow and the first layout's anchor (§10.5) sets it to the landed screen column.
- The Cursor is stored in `localStorage` under `cursor` and restored on load — a reload or a route change — clamped to the Document, with its **ScreenRow** revealed as the first layout's anchor (§10.5); on a `pointer: coarse` device it is neither read nor written (§12.4).
- The **Viewport**'s top **ScreenRow** is stored under `top` as the **MdRow** and first **MdCell** that **ScreenRow** starts at, together with the **Route** it belongs to, written on scroll-end settlement (§11.3). A load on that **Route** opens the **Viewport** there — clamped to the Document — before the reveal pulls it for the restored **Cursor**, and a load on another **Route** ignores it; on a `pointer: coarse` device it is neither read nor written (§12.4).

### 12.2 Motions

- **`j` / `k`** — one **Row** down/up in the flattened Row list (crossing Lines), landing at `min(rowStart + desiredColumn, rowLastChar)`. Clamped at the Document's first/last Row.
- **`h` / `l`** — walk the logical Char sequence: `l` at a Row's last cell continues to the next Row's first cell (`col + 1` in the Line), `h` crosses back. Clamped at the Line's ends — no virtual column past the last Char.
- **Arrow keys** — `ArrowLeft` `ArrowRight` `ArrowUp` `ArrowDown` are the same bindings as `h` `l` `k` `j`, listed beside them on the homepage keymap (§16.2).
- **`^`** — targets the logical **Line**: first non-blank Char (last Char on an all-blank Line, col 0 on an empty Line). **`0` / `$`** target the **ScreenRow**: `0` → its first Cell, `$` → its last Cell. Each sets the desired column to the landed screen column.
- **`w` / `b` / `e`** — a **Word** is a maximal run of MdCells of one class: **keyword** (any Unicode letter or digit, or `_`), **punctuation** (any other non-blank character) or blank (vim's default `iskeyword` rule). The Document is one stream: Line boundaries and blank Lines are crossed as whitespace, except that `w` stops at each empty MdRow; motions clamp at the Document ends.
  - `w` → first char of the next word, or column 0 of the next empty MdRow;
  - `e` → last char of the current word, else of the next word;
  - `b` → first char of the current word, else of the previous word.
- **`W` / `B` / `E` / `gE`** — a **WORD** is a maximal run of non-blank **MdCells** within an **MdRow**: every non-blank cell belongs to exactly one WORD whatever its class — keyword, punctuation or markup glyph — and blanks alone separate WORDs. `W`, `B` and `E` are `w`, `b` and `e` keyed on WORD runs, with the same row-crossing and Document-end clamping: `W` → first char of the next WORD, `B` → first char of the previous WORD, `E` → last char of the current WORD else of the next, `gE` → last char of the previous WORD.
- **`gg` / `G`** — first and last **Line** of the Document, landing on the first non-blank Char (same rule as `^`), setting the desired column.
- **`Ctrl-D` / `Ctrl-U`** — `half = max(1, floor(rows / 2))` Rows, using the same vertical rule as `j`/`k` (honouring the desired column), clamped at the Document ends; the scroll offset is then adjusted minimally to keep the Cursor's Row visible.
- **`f{char}` / `t{char}` / `F{char}` / `T{char}`** — a **Find**: the target is the pressed key's single character, matched case-sensitively against each **MdCell**'s `ch` (blanks and markup glyphs included), searched in the current **MdRow** only — across the **ScreenRows** it wrapped onto, never into another MdRow, never wrapping. `f` lands on the next target, `t` on the cell before it, `F`/`T` the same backwards. A press whose label is not one character (`Ctrl-D`, `ArrowDown`, `Enter`, `Esc`) cancels the pending find with the cursor unmoved and no message.
- **`;` / `,`** — repeat the **Last find**: `;` the same character, direction and find-or-till, `,` the same with the direction reversed (`fo` then `,` behaves as `Fo`). The **Last find** lives in **Grid state** — a reload or a navigation forgets it.
- **`{` / `}`** — previous/next blank **MdRow**: a **Paragraph** is a run of non-blank MdRows bounded by blank ones, so `}` lands on the blank MdRow closing the current paragraph and `{` on the blank one above it, column 0, clamped to the Document's first/last MdRow.
- **`Ctrl-F` / `Ctrl-B`** — `rows` **ScreenRows** by the same vertical rule as `Ctrl-D`/`Ctrl-U` (desired column honoured, clamped at the Document ends), then the scroll offset adjusted minimally to keep the Cursor's Row visible.
- **`ge`** — the last char of the previous **Word** (the `e` rule backwards), crossing blank MdRows, clamped at the Document start.
- **`H` / `M` / `L`** — the viewport's first **ScreenRow**, its middle (`topScreenRow + floor(rows / 2)`) and its last ScreenRow, clamped to the Document's last ScreenRow. On the landed ScreenRow the Cursor takes the row's first non-blank cell, else the row's first cell when it is blank throughout; each is a jump, so the desired column becomes the landed screen column.

- **`(` / `)`** — a **Sentence** ends at a terminator cell (`.`/`!`/`?`) followed, after any run of closing cells (`)` `]` `"` `'`), by a blank cell or the end of the MdRow; a blank MdRow bounds one too, so a `.` in `https://x.y` never ends a sentence. `)` lands on the first non-blank cell of the next sentence, crossing MdRows; `(` on the first non-blank of the current sentence unless already there, else of the one before; both clamp at the Document ends and reset the desired column.
- **`+` / `-` / `Enter`** — one MdRow down/up, landing on the row's first non-blank cell by `^`'s rule (all-blank → its last cell, empty → column 0), the desired column reset and clamped at the Document ends.
- **`g_`** — the last non-blank cell of the current MdRow, falling back to its last cell when blank throughout; an absolute target, so it drops a count and resets the desired column.
- **`gj` / `gk`, `g0` / `g$`** — keymap aliases: `gj`/`gk` are `j`/`k`; `g0`/`g$` are `0`/`$`, which already end the ScreenRow.
- **`zt` / `zz` / `zb`** — set the scroll so the Cursor's ScreenRow becomes the viewport's top, centre (`topScreenRow + floor(rows / 2)`) or bottom ScreenRow, the Cursor's cell unmoved; the scroll clamps to the Document, so a row near the end may not reach the top. **`z<CR>` / `z.` / `z-`** scroll the same three ways and then land the Cursor on the first non-blank cell of the ScreenRow now at that position, resetting the desired column. None takes a count.
- **`Space` / `Backspace`** — the same bindings as `Ctrl-F` / `Ctrl-B`.
- **Counts** — a **Count** is a number typed before a motion, at least 1; `0` only continues a count after a non-zero digit, so `0` alone stays the line-start motion (`0gg` reads as `0` then `gg`).
  - Every countable motion repeats its single-step move count times (`3j`, `3w`, `3W`, `2gE`, `2(`, `3+`, `2gj`, `2Ctrl-D`, `2fx`, `3;`, `2}`, `2ge`, `2Ctrl-F`), inheriting the clamping and desired-column handling above, and stopping at the last step that could still move — so `2fx` with one `x` ahead lands on that `x`. `0`/`^`/`$` are absolute targets and drop the count.
  - `{count}gg` and `{count}G` read the count as an address: **MdRow** `count` (the Gutter's 1-based number), landing on its first non-blank cell with the desired column set to the landed screen column; a count past the last row clamps to it.
  - `g` stays a prefix: a count then `g` waits for the second key (`g` jumps, `f` follows a link, `t` toggles the theme), so `{count}g` never fires on its own.
  - A count in front of a binding that cannot use one is dropped and the binding runs (`3gf`); `3x` is `unknown key: x` (§13.2).
  - `resolveKey` returns the count with the motion (`{ kind: "motion", motion, count }`); a counted `gg`/`G` is the `line-address` motion (target **MdRow** `count - 1`), and `moveMdCursor` takes the count.

### 12.3 Cursor paint

The Cursor's Cell renders with the `Cursor` highlight group's colours **in place of** the Char's own group, and drops the Char's own weight and slant, so a cursor on `markup.heading.1`, `markup.strong` or `markup.italic` reads as a solid block. Legal on any Cell, filler included. Every cell span carries its own group in `data-group`; the cursor is a separate marker attribute on the span, styled only under `@media (pointer: fine)` (§12.4). Repainted by toggling the marker on the affected cell spans — no Row re-render. The Cell pulses on a CSS animation. Sitting in a **Link run**, the Cursor underlines that whole run, wherever it wrapped (§17). The grid states the **ScreenCursor**'s position on the `data-grid` element as `data-cursor-row` and `data-cursor-col`, and the Cursor Cell's Char as `data-cursor-ch`, so the Playwright specs read the Cursor's position instead of deriving it from **ScreenCell** order (§19.3). The **ScreenRow** holding the Cursor carries `data-cursorline` and, under `@media (pointer: fine)`, is painted with the `cursorLine` background so the whole screenline reads as the current line (§12.4); the **Gutter** and its padding cell keep their own backgrounds.

The **ScreenCursor**'s paint **Glides** after every key-driven **Motion**: the destination is the **ScreenCursor** from the first frame — `data-cursor-row`, `data-cursor-col`, `data-cursor-ch`, `data-cursorline` and the persisted **MdCursor** all report it — while one overlay Cursor, in the `Cursor` group's colours and pulse, travels from the cell it left to the destination cell, the destination's own cursor paint withheld until it lands. The tween is a straight pixel move over `min(120 ms, 4 ms × d)`, eased out, `d` the larger of the **ScreenRow** delta and the screen-column delta, so a one-cell move finishes within a frame. Any interruption — another key, a wheel or touch scroll, a reflow, a navigation — ends the **Glide** with the overlay at the destination and never retargets it; the next key-driven move starts a fresh **Glide** from there. **Reflow**, scroll-end settlement and clicks never **Glide**, nor does anything under `prefers-reduced-motion: reduce` or on a coarse pointer (§12.4); a motion landing where the **MdCursor** already sits has nothing to **Glide**.

### 12.4 Coarse pointers

On a touch-primary device (`@media (pointer: coarse)`) the Cursor does not exist: no Cell carries the `data-cursor` marker, no **ScreenRow** the `data-cursorline` marker, the grid states no `data-cursor-row`/`data-cursor-col`/`data-cursor-ch`, the `Cursor` and `cursorLine` styling sits inside `@media (pointer: fine)` so nothing paints or pulses, and neither `localStorage.cursor` nor `localStorage.top` is read or written (§12.1). The keymaps are disabled — every key is inert, including `gt` (§15.3). The status row shows only the route (§13.1). Taps still work: a tap on a Cell where `gf` resolves follows the link (§17), and a tap anywhere else does nothing. Nothing else changes — scrolling, the **Gutter** and the rest of the layout behave as on a fine pointer.

---

## 13. Status row and messages

### 13.1 Contents

```
<route>  <line>:<col>  NORMAL      [typed keys]
```

- `<route>` is the document's route (`/`, `/about`).
- `<line>:<col>` is the **Cursor**'s logical position, 1-based, vim-style; on a `pointer: coarse` device the status row shows only `<route>` (§12.4).
- `NORMAL` is the mode label.
- The right end shows the pending key sequence as it is typed — `3`, then `3g` (§12.2) — cleared when the motion fires or the sequence is dropped; the other three fields never move.
- The markdown source file path is not shown.
- The row spans the full width — `cols + gutterCols` cells from column 0 — and its text is padded left by the Gutter's width, so the fields start at the text grid's first column (§10.6).

### 13.2 Messages

Only failures produce one, in plain lowercase words (no `E…` codes):

- `no link under cursor` — `gf` on a Cell with no target;
- `unknown key: x` — an unmatched key (a leading count is dropped, §12.2);
- `no "z" on line` — a **Find** or a repeat with no match ahead in the **MdRow** (the character is quoted so a blank target reads `no " " on line`);
- `no previous find` — `;` or `,` before any `f`/`t`/`F`/`T`.

Successful actions show nothing.

### 13.3 Display and clearing

A message replaces the whole row's text. The next keypress clears it and is then processed normally (never swallowed). No timeout.

### 13.4 Styling

The whole row, messages included, uses the `StatusLine` highlight group. No separate message or error group.

---

## 14. Links and `gf`

### 14.1 Link run

Every char of a link's source span — `[`, the label, `]`, `(`, the destination, `)` — carries the same resolved target in its `link` field, so `gf` (and a click, §17) resolves from any Cell of the run.

### 14.2 Targets

- An internal link (a relative destination resolving to a content file, e.g. `about.md`, `../blog/post.md`) is rewritten at build time to its route (`/about`, `/blog/post`).
- A root-absolute destination (`/blog`) is resolved against the route table and kept as its own route; one that matches no route fails the build like any other missing target.
- A root-absolute destination naming a file copied from `public/` (`/blog/x.webp`, `/resume.pdf`) is kept verbatim, and its cells carry `newTab: true`.
- An external `http(s)://` or `mailto:` destination is kept verbatim, and its cells carry `newTab: true`.
- An anchor-only link (`[x](#section)`) gets **no** target (deferred, §20).

### 14.3 Navigation

- A target with `newTab: true` — an external URL or a public file: new tab, `window.open(url, "_blank", "noopener")`; the grid stays put and the Cursor is left on the Cell that followed the link.
- Every other target (a **Route**): same tab, `window.location.assign(route)` — a full server navigation.

### 14.4 Validation and failures

- Build: every internal link target is resolved against the route table; a missing one fails the build (non-zero exit, error naming the source file and the target).
- Runtime: `gf` on a Cell with no target → `no link under cursor` (§13.2).

---

## 15. Theme and toggle

### 15.1 Palettes

Both palettes are base16 slot maps on the root element, the same slot for the same group in each. Dark = base16 Tomorrow Night, light = base16 Tomorrow:

```
dark:  base00 #1d1f21  base01 #282a2e  base02 #373b41  base03 #969896
       base04 #b4b7b4  base05 #c5c8c6  base08 #cc6666  base09 #de935f
       base0A #f0c674  base0B #b5bd68  base0C #8abeb7  base0D #81a2be
       base0E #b294bb  base0F #a3685a

light: base00 #f5f5f5  base01 #e0e0e0  base02 #c5c8c6  base03 #b4b7b4
       base04 #969896  base05 #373b41  base08 #c82829  base09 #f5871f
       base0A #eab700  base0B #718c00  base0C #3e999f  base0D #4271ae
       base0E #8959a8  base0F #a3685a
```

The light palette's `base00` is softened from Tomorrow's `#ffffff` to `#f5f5f5`, so the page is not blindingly white.

### 15.2 Slot map (identical in both palettes)

- `text` — fg `base05`, bg `base00`.
- `markup.heading.1` … `.6` — `base09`, `base0A`, `base0B`, `base0C`, `base0D`, `base0F`.
- `markup.strong` — bold, colour inherited.
- `markup.italic` — italic, colour inherited.
- `markup.raw` — `base0B`.
- `punctuation.delimiter` — `base0F`.
- `punctuation.special` — `base03`.
- `markup.quote` — `base03`.
- `markup.list` — `base0D`.
- `markup.link.label` — `base0A`.
- `markup.link.url` — `base0C`.
- `Cursor` — bg `base05`, fg `base00` (inverted block).
- `StatusLine` — fg `base05`, bg `base01`.
- `lineNr` — fg `base03`, bg `base01` (the **Gutter**; a palette variable, not a **Highlight group**).
- `cursorLine` — bg `base01` (the **ScreenRow** holding the **Cursor**; a palette variable, not a **Highlight group**).
- `progress` — `base0A`, the same yellow as the **Find highlight**'s warn rank (the **Progress bar**'s fill; a palette variable, not a **Highlight group**).

One CSS-variable block per palette (`[data-theme="dark"]`, `[data-theme="light"]`), one declaration per **Highlight group** keyed by group name, plus the `lineNr` pair, `cursorLine`'s background and `progress`. `punctuation.special` and `markup.quote` share `base03` in both palettes, knowingly.

### 15.3 Toggle

`gt` toggles the theme. The toggle flips `data-theme` on the root element between `dark` and `light`, writes `localStorage.theme`, and triggers **no React re-render** — the palette is pure CSS.

### 15.4 Default and persistence

- First visit follows `prefers-color-scheme: light` → light, otherwise dark.
- An explicit choice wins on every later visit: `localStorage.theme` = `dark` | `light`; the key absent means "follow the system". No cookie, no server involvement.
- The resolved theme is set as `data-theme` on the root element by the inline `<head>` script (§9) before first paint — no wrong-palette flash.

---

## 16. Notice

### 16.1 Showing

The homepage shows the keymaps inline as markdown, so `/` never shows the notice and records `localStorage.noticeSeen` as true on load — the keymaps count as seen there, and a later visit to another route doesn't show the notice either.

The notice shows automatically on a first visit to a non-homepage route — except on a `pointer: coarse` device (§12.4), where it never shows at all. `localStorage` records that it has been seen, written when the notice is **dismissed** (not when it shows), so a reload mid-show shows it again and it never shows twice.

### 16.2 Content

One `<p>` holding the sentence verbatim — "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!" — with no heading, keymap list, close button or hint. The keymaps are readable on the homepage markdown.

### 16.3 Rendering

A paragraph pinned bottom-center of the viewport, styled from the root palette CSS variables (so it follows `gt`).

### 16.4 Dismissal

The notice goes on any key, any click, or after ~8s, whichever comes first. While it shows the grid stays live: no motion, scroll or scroll-end gating.

---

## 17. Mouse

One gesture: a **single left click**.

- Clicking a Cell where `gf` resolves moves the **Cursor** to that Cell (desired column = the clicked screen column) and follows the link — same resolution rule and same navigation handler as `gf`; on an external link the new tab opens and the Cursor stays on the clicked Cell. On a `pointer: coarse` device the Cursor does not exist and only the link follows (§12.4).
- Clicking any other Cell moves the **Cursor** to that Cell's `(line, col)` and sets the desired column to the clicked screen column; on a `pointer: coarse` device it does nothing (§12.4).
- A click on a filler Cell (a Row tail, an empty Line) clamps to the last **Char** of that Row (col 0 for an empty Line).
- A click on the status Row or outside the grid does nothing.
- A click on the Gutter does nothing (§10.6).
- A click that arrives mid-scroll settles the scroll first (§11.3), then applies to the Cell under the pointer.
- A **Link run** — every Cell where `gf` resolves — underlines and shows `cursor: pointer` when the pointer is over the run or the **Cursor** sits in it; the whole run, across every **ScreenRow** it wrapped onto, and either signal alone is enough. Both sit behind `@media (hover: hover) and (pointer: fine)`, so a coarse pointer never underlines. Each **ScreenRow**'s run segment carries a marker attribute holding the run's target; the client holds the active targets — the hovered run union the Cursor's run — `mouseover`/`mouseout` on the scroll container reads the run off the event target, and the underline and pointer are pure CSS off the marker, so no Row re-renders while the pointer moves within one run. The underline is a decoration, not a **Highlight group** — no palette variable.
- Everything else is inert: text selection is disabled on the grid (`user-select: none`), so drag and double click paint no browser selection; double click is simply two single clicks; drag, right click (the browser's own context menu stays) and middle click have no app behaviour; hover styling and the pointer change appear on a **Link run** only. The wheel remains the native scroll.

---

## 18. Tooling

### 18.1 TypeScript, lint, format

`tsconfig.json` — lasso's file with `"jsx": "react-jsx"`, `lib: ["ESNext", "DOM", "DOM.Iterable"]`, `types: ["node", "vite/client"]`, `include: ["src", "scripts", "e2e"]`. Strictness kept in full: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module: "preserve"`, `noEmit`. One tsconfig for server, scripts and client.

`eslint.config.mjs` — lasso's config with the type-aware block widened to `**/*.{ts,tsx}`, `eslint-plugin-react-hooks` recommended for `**/*.tsx`, and the existing rules kept: `strictTypeChecked` + `stylisticTypeChecked`, `strict-boolean-expressions`, `import-x/no-cycle`, `import-x/order`, `padding-line-between-statements`, and the `**/*.test.ts` override.

Prettier: `.prettierrc` is `{ "proseWrap": "never", "useTabs": false }`.

### 18.2 Runtime constraints (Node 24 native type stripping)

The shared pure modules must load in Node without a build step: relative imports carry the `.ts` extension, type-only imports use `type`, and only erasable syntax is allowed — no `enum`, no runtime `namespace`, no parameter properties, no `import =`/`export =`, no `.tsx` on the Node-imported path. `tsc --noEmit` with `erasableSyntaxOnly` enforces it.

### 18.3 Packages and scripts

`"type": "module"`, `engines.node >= 24`, runtime deps `@tanstack/redact` + `@tanstack/react-virtual` + `@tanstack/hotkeys` + `@tanstack/react-hotkeys` + `yaml` + `zod` + `tree-sitter` + `@tree-sitter-grammars/tree-sitter-markdown`; dev deps Vite, TypeScript `^6`, eslint `^10`, typescript-eslint `^8`, prettier `^3`, `@types/react` (JSX typechecking only), `@playwright/test`, `eslint-plugin-react-hooks`. No `react` or `react-dom`. Package manager: npm (`packageManager: npm@11.21.3`, the repo's existing choice).

Scripts: `build` (`vite build && node scripts/build.ts`), `build:content`, `start` (`node src/server/server.ts`), `lint`, `types` (`tsc`), `test` (`node --test`), `test:e2e` (`playwright test`), `prettier-check`, `prettier-format`, `ci` (test → lint → types → prettier-check → cloc) and `pre-push` (test → lint → types → prettier-check).

---

## 19. Testing

### 19.1 Weight

Tests are hard acceptance criteria. Each section above that defines behaviour names the test that pins it and its tier. The work is done when `node --test`, `tsc --noEmit` and the Playwright specs all pass.

### 19.2 Tiers (two, both mandatory)

- **`node --test`, Node 24 native type stripping, zero deps** — pure logic (char→cell §5.1, wrap §10.2, the scroll fraction §11.5, cursor/motions §12, link resolution §14), the build (two-pass parse §4, group vocabulary and paint order §4.3–4.5, routes and validation §6, artifacts §5.2 and §7.2) and the server (negotiation, 404s, headers §8, head filling §9).
- **Playwright in Chromium only, against the built site** — the keymap (`h j k l w b e ge 0 ^ $ gg G` `{`/`}`, `f`/`t`/`F`/`T` and `;`/`,`, `Ctrl-D`/`Ctrl-U`/`Ctrl-F`/`Ctrl-B`, counts, `gf` §12 and §14.3), the virtualizer window over the native scroll container and scroll-end settlement (§11.2–11.3), reflow on viewport resize, font ready and DPR change (§10), the status row (§13), the **Progress bar** (§11.5), the theme toggle and first-visit notice (§15, §16), mouse (§17), routes and the raw-markdown responses (§8).

No jsdom tier: it has no layout (every size 0, no `ResizeObserver`, no `document.fonts`, no `scrollTo`), so geometry would be stubbed, and Redact's React Testing Library compatibility is unverified.

### 19.3 Bar and layout

- Every test names the spec section it pins.
- Drives the public interface (exported function, component props, real key events), not internals.
- Expected values are literals, not recomputed from the code under test.
- No large snapshots; no timing sleeps — Playwright waits on an app-owned readiness marker (e.g. `data-app-ready`), since Redact exposes no React internals.
- Deterministic across runs.
- `*.test.ts` colocated beside the module it pins; Playwright specs in `e2e/*.spec.ts`.

### 19.4 Out of scope

Visual/screenshot regression, accessibility audits, performance benchmarks or budgets, coverage percentages, and every browser engine except Chromium.

---

## 20. Deferred beyond v1

Not in this spec; revisit as a later effort:

- **Images** — how a cell grid shows one (dialog, new tab, placeholder cell).
- **`/pattern` search** with `n`/`N` and a match highlight group.
- **Browser find-in-page (Cmd+F)** against the virtualized grid — a hidden mirror text layer vs querying the Document.
- **Search matches and navigation** — match highlighting, scrolling the virtualizer into view, moving the Cursor, next/prev keys.
- **Display-width-aware cells** — CJK, emoji, combining marks: measured advances or a `wcwidth` table, filler cells, grapheme segmentation.
- **Code-block syntax highlighting** — tree-sitter injection and token groups.
- **Beyond core keys** — operators, visual mode, registers, text objects.
- **Client-side navigation / page transitions** — v1 internal links do a full server navigation.
- **Anchor links (`#section`)** — v1 gives them no target.
- **Deployment / hosting.**
- **Screen-reader access** — a visually hidden semantic HTML copy of the current document.

Ruled out of v1 entirely (won't return without a new destination): **tables and footnotes**. (Counts were ruled out here too, and have since been taken up — [decision 22](decisions/22-counts-RESOLVED.md).)

