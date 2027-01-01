# 04: a top-level error boundary

**What to build:** a Redact class error boundary in `main.tsx` wrapping `<App>`, catching render and lifecycle errors from **App**/**Grid** and the `invalid` **PageData** case. Its fallback is a static, grid-free `<main>` — a message and a link home — styled from the root palette variables, and it reports the caught error with `console.error`. `<InvalidPage>` is deleted with it.

**Blocked by:** 03

- [ ] A class error boundary (`getDerivedStateFromError` / `componentDidCatch`) wraps `<App>` in `main.tsx`
- [ ] A render throw inside **Grid** shows the static fallback, not a blank page, and no `<Grid>` is in the DOM
- [ ] The fallback carries a link home and no **Grid**, no **Gutter**, no statusline
- [ ] The caught error is reported with `console.error`
- [ ] `invalid` **PageData** renders the same fallback, and `<InvalidPage>` is deleted
- [ ] A throw in a `grid-runtime` listener, a `dispatch` reducer or a **Grid effect** stays uncaught — no crash channel in **Grid state**
- [ ] A node test throws inside a child and asserts the fallback renders
- [ ] The pre-render `missing #root` throw and the server's bare 500 are untouched

## Comments
