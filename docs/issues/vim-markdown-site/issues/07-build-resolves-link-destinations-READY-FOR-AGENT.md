# 07: Build resolves link destinations to routes

Blocked by: None (can start immediately)

## What to build

The content build turning each link's destination into a target: a relative `.md` destination becomes its route, an `http(s)://` destination is kept verbatim, an anchor-only link gets no target — and that target is stamped on every Char of the link's source span so the artifact carries it.

## Acceptance criteria

- [ ] an internal destination resolving to a content file (e.g. `about.md`, `../blog/post.md`) is rewritten to its route; an `http(s)://` destination is kept verbatim; an anchor-only link gets no target (§14.2)
- [ ] every char of a link span (`[`, label, `]`, `(`, destination, `)`) carries the resolved target in its `link` field (§14.1)
- [ ] node tests cover the three destination rules and the run-wide stamp (§19.2)
