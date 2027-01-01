# 03: `PageData` loses the `not-found` kind

**What to build:** `PageData` becomes `page | invalid`, and the client's `<NotFound>` component is deleted. A missing or malformed `#page-data` parses as `invalid`, which keeps rendering `<InvalidPage>` until ticket 04's boundary replaces it.

**Blocked by:** 02

- [ ] `PageData` is `{ kind: "page"; page: Page } | { kind: "invalid" }`, with no `not-found` kind
- [ ] `parsePageData(null)` returns `{ kind: "invalid" }`
- [ ] `App` renders `<Grid>` for `page` and `<InvalidPage>` for `invalid`
- [ ] `<NotFound>` is deleted with its cases in `page-data.test.ts`; `<InvalidPage>` stays for 04
- [ ] No 404 flag threads through the **Page artifact**, the page JSON or the shell

## Comments
