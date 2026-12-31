# 02: the router mounts the mirror from the declared prefix

**What to build:** the artifact module declares the markdown mirror — its prefix and its directory — as one value, and `handler.ts` builds the static route and its `filePrefix` from it instead of the literal `"/markdown/"`. One test reads a page's markdown through the router at the URL the artifact module gives.

**Blocked by:** 01

- [ ] The mirror's prefix and directory are declared once, in `page-artifacts.ts`
- [ ] `handler.ts` has no markdown URL literal and mounts nothing the artifact module does not declare
- [ ] A test requests a page's markdown at the URL the artifact module produces and asserts the body, content type and cache headers
- [ ] `GET /markdown/<path>.md` still serves the raw copy with the same headers; a path outside the directory is still a 404
- [ ] The page routes still win over the `/blog/` static mount, and no route's ordering changes
- [ ] The existing handler, page-routes and shell tests pass with no expectation changed

## Comments
