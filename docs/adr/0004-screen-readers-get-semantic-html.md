# Screen readers get semantic HTML, not the grid

The grid paints one cell per character, so its DOM is meaningless to assistive technology and is now `aria-hidden="true"`. Instead a **Screen-reader document** is rendered into a visually-hidden `<main>` from the same tree-sitter parse that produces the **Document**: real `h1`–`h6`, lists, blockquotes, `<pre><code>` fences and `<a href>` links resolved through the same `linkTarget` the grid follows, `target="_blank"` where the grid would open a new tab. The parse throws on any node the renderer does not handle, so a new construct fails the build rather than quietly giving screen-reader users a worse page. Vim keys listen on the grid container rather than `window`, so they stop the moment focus leaves the grid for a link.

## Considered Options

- **Hand screen readers the markdown body verbatim** — the **Document**'s cells joined back, or the `/markdown/` artifact. Cheapest, always in sync, but a screen reader reads `[blog](/blog)` as punctuation and there are no activatable links, so a screen-reader user cannot navigate the site at all.
- **Plain text with the markdown stripped.** A third rendition to drift from the other two, and it still has no links unless URLs are kept.
- **Client-rendered from the embedded page data.** Needs the markdown parse in the bundle; the server already has the trees.
- **Degrading unsupported nodes to text instead of throwing.** Nothing breaks, but the gap is invisible until someone reads the page with a screen reader.
- **Keeping keys on `window`.** Screen-reader users tabbing the new links would still drive an invisible cursor, and `gf` would navigate from it.
