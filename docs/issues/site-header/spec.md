# Spec: site header

Every page opens with a **Header** — site navigation written as ordinary markdown in the page's own source, not chrome. It lives in the **Document**, so the model already covers it: it is the first four **MdRows**, the **Gutter** numbers it from 1, the **MdCursor** reaches it with `k`, its cells carry `link` targets so `gf` and click follow it, and it wraps like any other **MdRow**.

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
- **Narrow widths**: the header wraps like any prose row — greedy word-wrap, so the separators trail wrapped rows (`[elanmed.dev](/)** ·`) at narrow `cols`; no special wrapping or separator glyphs.
- **Cursor**: no special case. A fresh visit opens on the brand link's first `*` (**MdCursor** `{mdRow: 0, mdCol: 0}`), `gg` lands on the header's first non-blank, and the **Gutter** numbers the header row 1.

## Authoring rule

The header is authored in every `content/**/*.md` — `index.md` included, so the homepage links to itself like any page — not injected by the build: what you see in the source is what the grid shows, and crawlers reading the raw `.md` see the nav links too. It sits directly after the frontmatter fence (the blank row after the fence is consumed by the frontmatter split, so the block starts at **MdRow** 1).

The 404 page has no **Document** (no page data), so it carries no header and no check applies to it. The build validates it: a content file whose first four **MdRows** do not match the canonical block — link line, blank row, `---`, blank row — fails the content build with `<file>: missing header` (`<file>` the content-relative path, as the tab check reports it) (the same error shape as the tab check in `parsePage`). Because links in the header are root-absolute, the header text is byte-identical in every file regardless of directory depth, so the check is a plain line comparison.

## The blog list page

`content/blog/index.md` (route `/blog`) holds the list of posts, authored markdown with a list item per post (`- [Title](/blog/slug)`); posts live beside it at `content/blog/<slug>.md` (route `/blog/<slug>`).

The content build checks the list against the directory: every `content/blog/*.md` must be linked from the list page, and every post link on the list page must resolve to a post, failing naming the file. The existing unresolved-link check already covers the second half; the first half is new.

## Root-absolute link destinations

`linkTarget` resolves a destination starting with `/` against the route table and returns it as the route (`/blog` → `/blog`), throwing `unknown link target /x` when no route matches. External `http(s)` destinations and relative `.md` destinations behave as before. This extends §14.2 of the site spec, which previously gave every `/`-prefixed destination no target.

## Highlighting

- **Bold brand**: the narrow-span-wins rule (§4.5) would give a link's label `markup.link.label` over the surrounding `strong_emphasis`, so the inline query adds `(strong_emphasis (inline_link (link_text) @markup.strong))` after the link rules: a link label inside strong emphasis paints `markup.strong`, its `**` delimiters staying `punctuation.delimiter`.
- **Divider**: `(thematic_break) @punctuation.special` in the block query.

## Pending

- **The blog-list check** — not implemented yet.

Implementation tickets: [issues/](issues/) — 01 root-absolute links, 02 header highlights, 03 header build check, 04 author the header in content, 05 blog list check.

Dropped during grilling: a rule requiring every content `.md` to end with two newlines (it contradicts Prettier, which collapses a second trailing newline, and `content/` is inside `prettier-check`).

## Current state

Tickets 01–04 are done: `src/server/links.ts` resolves root-absolute destinations against the route table, the highlight queries paint the `---` divider and the bold brand label, `buildContent` fails with `<file>: missing header` when a content file does not open with the canonical block, and every `content/**/*.md` (including `resume.md` and `blog/index.md`) opens with the header. The blog-list check is untouched by this spec.
