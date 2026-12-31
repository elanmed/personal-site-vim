# Spec: screen-reader document

## Problem Statement

A screen-reader user visiting the site gets nothing it can use. The grid paints one character per **MdCell**, so a page reaches assistive technology as a wall of unlabelled characters and one-character paint spans: no headings, no lists, no link targets, nothing in a links list and nothing to tab to. A screen-reader user cannot read the page's structure and cannot navigate the site at all.

## Solution

Every page now carries a **Screen-reader document**: the **Document**'s markdown rendered as semantic HTML — real headings, lists, blockquotes, code blocks and activatable links — inside a visually-hidden `<main>`. The grid is `aria-hidden="true"`, so assistive technology gets the semantic rendition and never the character grid; sighted readers get the grid and never the `<main>`. Vim keys act on the grid only while the grid has focus, so a screen-reader user tabbing the new links does not drive an invisible **MdCursor**.

## User Stories

1. As a screen-reader user, I want the page's headings exposed as headings, so that I can skim the page and jump between sections.
2. As a screen-reader user, I want the page's lists exposed as lists, so that I know how many items there are and where each starts.
3. As a screen-reader user, I want blockquotes, thematic breaks and fenced code blocks exposed as what they are, so that I can tell quoted words and code from prose.
4. As a screen-reader user, I want every link exposed as a link with its label as its accessible name, so that my screen reader lists the links and my browser tabs through them.
5. As a screen-reader user, I want a link's destination to be the same route the grid follows, so that both renditions send me to the same page.
6. As a screen-reader user, I want an external link to announce that it opens in a new tab, so that I am not surprised by a new window.
7. As a screen-reader user, I want inline emphasis, strong emphasis, strikethrough, inline code and hard line breaks to survive as the same kinds of emphasis, so that the prose keeps its meaning.
8. As a screen-reader user, I want a page's frontmatter to be absent from what I read, so that I do not hear the title and description twice.
9. As a screen-reader user, I want the **Header**'s nav links in the page's content, so that I can move to the blog and the homepage from any page.
10. As a screen-reader user, I want the grid, its **Gutter**, its **Glide** overlay and the **Notice** to be absent from my reading, so that I never hear the same characters twice.
11. As a screen-reader user who tabs to a link, I want vim keys to stop acting on the grid, so that pressing `j`, `d` or `gf` cannot drive or navigate from a cursor I cannot see.
12. As a screen-reader user on a coarse-pointer device, I want the same semantic rendition, so that the feature does not assume a keyboard or a desktop.
13. As a screen-reader user, I want the 404 page to read as a 404 page, so that a bad URL does not leave me with an empty document.
14. As the site's author, I want a content construct the renderer does not handle to fail the content build, so that the screen-reader rendition can never silently fall behind the grid.
15. As the site's author, I want the same link resolution behind both renditions, so that a content file's links cannot mean one thing to the grid and another to a screen reader.
16. As the site's author, I want the **Screen-reader document** to be a page artifact written and read by the module that already owns the **Route** ↔ artifact mapping, so that a page's files stay owned in one place.

## Implementation Decisions

- **The rendition is semantic HTML, not markdown text.** Verbatim markdown is cheaper and always in sync, but a screen reader reads `[blog](/blog)` as punctuation and there are no activatable links, so it does not solve the problem. Plain text loses the link targets a third time.
- **Server-rendered, from the same parse as the Document.** The renderer walks the same tree-sitter block and inline trees the **Document** is built from, in the server, and emits HTML. The parse is lifted so both renditions consume the trees from one entry point rather than parsing twice.
- **A third page artifact.** The content build renders each page's **Screen-reader document** into its own artifact beside the page JSON and the raw markdown copy, mirroring the source path. The module that owns the **Page artifact** mapping writes and reads it; the shell fill takes the rendered HTML as an input. This is what makes the build — not server startup — the place an unknown construct fails.
- **Unknown node type throws.** A construct the renderer does not handle (an image, a raw HTML block, a table) fails the content build, naming the file and the node type, the way the **Document**'s parse already fails on what it cannot place. No silent degradation.
- **Frontmatter is dropped.** The renderer starts from the markdown body; the title and description already reach assistive technology through the page's `<title>` and description meta.
- **The shell emits it as a visually-hidden `<main>`.** The `<main>` lands at the body marker, before the grid's mount point, and carries a class whose rule lives in the shell's stylesheet: out of sight but in the accessibility tree (a 1px clipped box, normal white-space so `<pre>` still governs code blocks). One landmark, no labelling bookkeeping.
- **The grid is `aria-hidden="true"`.** One attribute on the grid container also silences the **Gutter**, the **Glide** overlay and the **Notice**, which all render inside it.
- **Links reuse `linkTarget`.** A link run's resolved target becomes the `href`, `target="_blank" rel="noopener"` where the **Link target** opens a new tab, so both renditions agree on destination and tab behaviour. Only the link's label is inside the anchor.
- **Vim keys move to the grid container.** The keydown listener attaches to the grid container rather than `window`; the container is focusable and focused on mount, so sighted behaviour is unchanged, and focus leaving for a screen-reader link stops the keys.
- **The not-found page has no Screen-reader document.** It has no **Document**; its own content is already plain text for assistive technology.

## Testing Decisions

- Test external behaviour, not implementation details: the renderer is tested by the HTML it returns for a given markdown source, not by the functions it calls internally.
- **Render the screen-reader document** — a node-tier suite over the markdown-to-HTML behaviour: every block construct, both heading forms, ordered and unordered lists, blockquote, fenced code with and without a language, thematic break, inline emphasis/strong/strikethrough/code/autolink/shortcut link/escape/hard break, a link label versus its full link run, the new-tab attributes, frontmatter dropped, and the throw on an unknown node. Prior art: the **Document** parse suite.
- **Shell fill** — the existing shell suite gains the body marker case: the `<main>` and its class appear where the marker was, and the not-found shell has none.
- **Page artifact mapping** — the existing artifact suite gains the third file: written under the mirrored path, read back, and the duplicate-route rule unchanged.
- **Browser (Playwright)** — one spec covering what only a browser can see: the grid container is `aria-hidden="true"`, the `main` landmark resolves with readable text and a real link, and `j` no longer moves the cursor once focus has left the grid for a link.
- **Key handling** — the pure key-press decision suite stays as it is; the listener's attachment point is covered by the browser spec rather than by mocking `window` in node.

## Out of Scope

- Screen-reader detection, a user preference toggle, or any client-side switching between the two renditions: the `<main>` is always in the document and the grid is always hidden from assistive technology.
- Accessible names, roles or ARIA on the grid itself — the grid is hidden, not described.
- Auditing the site with a real screen reader (NVDA, VoiceOver, Orca) in CI, and any accessibility audit tooling.
- Changing the `/markdown/` artifact, content negotiation, or the `<noscript>` fallbacks.
- Back-links, a skip link, or a second landmark: one `<main>` per page.
- The 404 page's own content beyond it having no Screen-reader document.

## Further Notes

- `docs/adr/0004-screen-readers-get-semantic-html.md` records the decision and the alternatives rejected (verbatim markdown, plain text, client rendering, degrade-on-unknown, keys on `window`).
- The HTML payload grows by roughly the size of the markdown (~15 KB on the largest post) against a page that already ships several hundred KB of page data — a non-issue.
- Every content file opens with the **Header**, so the nav links arrive in the Screen-reader document for free, as a paragraph of two links followed by a thematic break.
