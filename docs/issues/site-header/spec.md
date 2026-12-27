# Spec: site header

Every page opens with a **Header** — site navigation written as ordinary markdown in the page's own source, not chrome. It lives in the **Document**, so the model already covers it: it is **MdRow** 1, the **Gutter** numbers it, the **MdCursor** reaches it with `k`, its cells carry `link` targets so `gf` and click follow it, and it wraps like any other **MdRow**.

## The header row

The canonical header is four **MdRows** — the link line, a blank row, the `---` divider, a blank row — followed by the page's own content:

```
**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)

---

# A long document
```

- **Brand**: `**[elanmed.dev](/)**` — the homepage link, bolded in source.
- **Links**: `[resume](/resume)` and `[blog](/blog)`, separated from each other and from the brand by `·` (space, middle dot, space).
- **Divider**: a `---` thematic break two rows below, with a blank row between it and the link line (a `---` directly under the paragraph is a setext heading, not a divider) and a blank row after it, closing the header block.
- The header is **not pinned**: it scrolls away with the page. The grid is unchanged otherwise — the header is ordinary content rows, not a chrome band.
- **Cursor**: no special case. A fresh visit opens on the brand link's first `*` (**MdCursor** `{mdRow: 0, mdCol: 0}`), `gg` lands on the header's first non-blank, and the **Gutter** numbers the header row 1.

## Authoring rule

The header is authored in every `content/**/*.md`, not injected by the build: what you see in the source is what the grid shows, and crawlers reading the raw `.md` see the nav links too.

The build validates it: a content file whose first four **MdRows** do not match the canonical block — link line, blank row, `---`, blank row — fails the content build with `content/<file>: missing header` (the same error shape as the tab check in `parsePage`). Because links in the header are root-absolute, the header text is byte-identical in every file regardless of directory depth, so the check is a plain line comparison.

## Root-absolute link destinations

`linkTarget` resolves a destination starting with `/` against the route table and returns it as the route (`/blog` → `/blog`), throwing `unknown link target /x` when no route matches. External `http(s)` destinations and relative `.md` destinations behave as before. This extends §14.2 of the site spec, which previously gave every `/`-prefixed destination no target.

## Highlighting

- **Bold brand**: the narrow-span-wins rule (§4.5) would give a link's label `markup.link.label` over the surrounding `strong_emphasis`, so the inline query adds `(strong_emphasis (inline_link (link_text) @markup.strong))` after the link rules: a link label inside strong emphasis paints `markup.strong`, its `**` delimiters staying `punctuation.delimiter`.
- **Divider**: `(thematic_break) @punctuation.special` in the block query.

## Pending

- **The canonical-header build check** — not implemented yet.

Dropped during grilling: a rule requiring every content `.md` to end with two newlines (it contradicts Prettier, which collapses a second trailing newline, and `content/` is inside `prettier-check`).

## Current state

Design agreed, nothing implemented: `src/server/links.ts`, the highlight queries and `content/` are untouched by this spec.
