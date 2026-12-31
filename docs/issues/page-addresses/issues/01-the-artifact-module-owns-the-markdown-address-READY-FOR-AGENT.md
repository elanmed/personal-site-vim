# 01: the artifact module owns the markdown address

**What to build:** `markdownUrlFor` moves into `page-artifacts.ts` next to `routeFor`, computed from the same `relPath` knowledge, and `page-routes.ts` asks for it instead of building `"/markdown"` plus `toMdPath` itself.

**Blocked by:** None (can start immediately)

- [ ] `markdownUrlFor` lives in `page-artifacts.ts` and returns today's URLs for every artifact path
- [ ] `page-routes.ts` no longer constructs a markdown URL and no longer imports `toMdPath` for one
- [ ] The shell's `noscript` refresh still points at the same URL for every page
- [ ] `page-artifacts.test.ts` covers the URL for the homepage, a nested page and a blog post
- [ ] The existing tests pass with no expectation changed

## Comments
