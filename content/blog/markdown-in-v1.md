---
title: Markdown in v1
description: Headings, emphasis, links, lists, code blocks and blockquotes — verbatim.
---

**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)

---

# Markdown in v1

Version 1 renders markdown verbatim: headings, paragraphs, emphasis and strong, inline code, links, lists, blockquotes and fenced code blocks. Every source character stays on the grid.

```ts
const grid = "characters";
const keys = "hjkl";
```

## Links

Internal links resolve against the route table at build time, so a link to a page that no longer exists fails the content build rather than shipping a dead target. External links open in a new tab, with the cursor left on the link.

See [Why a grid](/blog/why-a-grid) and [Keyboard first](/blog/keyboard-first).
