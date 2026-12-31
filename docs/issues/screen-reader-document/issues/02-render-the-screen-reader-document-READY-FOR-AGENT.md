# 02: Render the screen-reader document

**What to build:** A **Screen-reader document** can be produced from a page's markdown body: semantic HTML carrying the page's real structure — `h1`–`h6` for both heading forms, lists, list items, blockquotes, fenced code blocks as `pre`/`code` with the fence language as a class, thematic breaks, and paragraphs — with inline emphasis, strong emphasis, strikethrough, inline code, escapes, hard line breaks and escapes-escaped text inside them. Links become real anchors resolved through the same **Link target** the grid follows, the anchor text the link's label alone, `target="_blank"` with `rel="noopener"` where the target opens a new tab, and autolinks and shortcut links resolved the same way. Frontmatter metadata is dropped. Any node the renderer does not handle — an image, a raw HTML block, a table — throws, naming the node type.

**Blocked by:** 01 (share the markdown parse)

- [ ] Every block construct renders as the semantic element named above; a fence with no language emits no language class
- [ ] Every inline construct renders, and a link run's anchor carries only its label with the resolved href
- [ ] A new-tab target renders `target="_blank" rel="noopener"`; an internal route does not
- [ ] Frontmatter does not appear in the output
- [ ] An unhandled node type throws with the node type in the message
- [ ] Node-tier tests cover each case against returned HTML, following the **Document** parse suite's style
