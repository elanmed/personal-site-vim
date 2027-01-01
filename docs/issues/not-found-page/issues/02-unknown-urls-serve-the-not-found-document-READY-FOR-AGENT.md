# 02: unknown URLs serve the Not-found document

**What to build:** an unknown URL answers HTTP 404 with the **Not-found document**'s shell filled exactly as a page's is — title, description, `#page-data`, **Screen-reader document** — and, for `Accept: text/markdown`, with that document's markdown as `text/markdown; charset=utf-8`. `renderNotFoundShell` and the `NOT_FOUND` string are deleted; the server reads the artifact through the module that owns the **Page artifact** mapping.

**Blocked by:** 01

- [ ] An unknown URL answers HTTP 404 with the full shell fill of the **Not-found document**, so the client renders the **Grid**
- [ ] The same response carries the **Not-found document**'s **Screen-reader document** in `<main class="screen-reader-document">`
- [ ] `Accept: text/markdown` on an unknown URL answers HTTP 404 with the **Not-found document**'s markdown, `text/markdown; charset=utf-8`, `Vary: Accept`, `no-cache`
- [ ] `Accept: text/markdown` on `/404` answers HTTP 200, like any page
- [ ] `renderNotFoundShell`, `NOT_FOUND` and the shell tests that pinned the marker-less 404 go; `renderShell` is the single fill
- [ ] A test asserts the unknown-URL shell body is byte-identical to `/404`'s, so the two fills cannot drift
- [ ] `GET /markdown/404.md` serves the copy as it does any page's

## Comments
