# 01: `content/404.md` is a required content file

**What to build:** the **Not-found document** as an ordinary source file — `content/404.md` opening with the canonical **Header** and frontmatter, written by the author — and a content-build check that fails with `content/404.md: missing` when it is absent. The file gets its **Page artifact** (page JSON, markdown copy, **Screen-reader document**) from the normal path, and `/404` enters the **Route** table like any page.

**Blocked by:** None (can start immediately)

- [ ] `content/404.md` exists, lowercase, with the canonical **Header** and frontmatter, and the author's not-found copy
- [ ] `routeTableFor` includes `/404`, so links in content may target it and `/404`'s own links resolve like any page's
- [ ] `buildContent` fails with `content/404.md: missing` when the file is absent (in the shape of the blog-list check)
- [ ] The file passes the tab check, the **Header** check and the unresolved-link check with no carve-out
- [ ] Its artifact is written to `dist/pages/404.json`, `dist/markdown/404.md` and `dist/screen-reader/404.html`
- [ ] The build is not a post: `assertBlogListLinksEveryPost` ignores it

## Comments
