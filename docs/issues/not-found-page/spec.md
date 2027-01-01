# Spec: Not-found document

The domain vocabulary (**Document**, **Header**, **Page artifact**, **Route**, **Screen-reader document**, **Notice**, **Visitor**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

A URL that matches no **Route** gets a page assembled in the server: a shell with no title, no head, no page data and a `<main>not found</main>` in its `<noscript>`, plus a client that renders `<main>not found</main>` from the absent `#page-data`. The 404 is not a **Document** — it is not authored, not in `content/`, not in the grid, and for an `Accept: text/markdown` client it is the literal body `not found`. A bad URL is the one page on a keyboard-driven site that cannot be navigated with keys.

The site also has no top-level error boundary: a render crash in **App** or **Grid** blanks the page, and a **Page artifact** whose `#page-data` fails to parse gets its own hand-written `<main>invalid page data</main>` with no path home.

## Solution

The 404 becomes a **Not-found document**: `content/404.md`, an ordinary **Document** at **Route** `/404` (HTTP 200), which every unknown URL also serves under HTTP 404. It is rendered, negotiated and persisted exactly like any other page — the grid, the vim keys, the **Notice**, the **Visitor**, the **Screen-reader document** — and the only thing that differs is the status. The server fills the shell from its **Page artifact** on unknown paths; the bespoke not-found shell and the client's `not-found` branch disappear.

A top-level error boundary around **App** catches render crashes and `invalid` page data and shows a static, grid-free fallback with a link home.

## User Stories

1. As a reader, I want a bad URL to show a real page I can navigate with vim keys, so that a typo does not leave me on a dead end.
2. As a reader, I want the 404 page to carry the **Header**, so that getting home is one link away.
3. As the site's author, I want the 404 content to be markdown I author at `content/404.md`, so that it is written and styled like every other page.
4. As the site's author, I want the build to fail when `content/404.md` is missing, so that a broken URL can never be a 500 or an empty shell.
5. As the site's author, I want the **Not-found document** to obey the same content rules as any file — **Header**, tab check, link resolution, frontmatter — so that no check carries a 404 carve-out.
6. As a reader at `/404`, I want an ordinary page with HTTP 200, so that the page is linkable like any other **Route**.
7. As a crawler or an `Accept: text/markdown` client, I want an unknown URL to answer HTTP 404 with the **Not-found document**'s markdown, so that negotiation is uniform.
8. As a screen-reader user, I want a bad URL to read the **Not-found document**'s **Screen-reader document**, so that the 404 is real content rather than one line.
9. As a reader on a bad URL, I want the statusline to show the URL as I typed it and the **Notice** to show, so that the page behaves like any other **Route**.
10. As a reader, I want a render crash to show a plain message and a link home, so that I am not left with a blank page.
11. As a developer, I want one code path filling the shell for `/404` and for unknown URLs, so that the two cannot drift apart.
12. As a developer, I want the client to keep knowing nothing about 404 status, so that no flag threads through **Page artifact** or page data.
13. As a developer, I want a listener or reducer throw to stay in the console, so that the boundary remains a render concept.
14. As a developer, I want the server's bare 500 to stay bare, so that a failure to read artifacts is not answered from the same broken artifacts.

## Implementation Decisions

1. **The 404 is authored markdown.** `content/404.md` is a required content file whose **Route** is `/404`; it carries the canonical **Header** and frontmatter like any file, and gets its **Page artifact** (page JSON, markdown copy, **Screen-reader document**) from the normal build path.
2. **`content/404.md` is required.** `buildContent` fails with a named error (`content/404.md: missing`) when the file is absent, in the shape of the blog-list check.
3. **Unknown URLs serve the same artifact.** `not-found.ts` fills the shell exactly as `page-routes.ts` does for a page — title, description, `#page-data`, **Screen-reader document** — and answers HTTP 404. `renderNotFoundShell` and its `<main>not found</main>` go.
4. **Negotiation is uniform.** `Accept: text/markdown` on an unknown URL answers HTTP 404 with the **Not-found document**'s markdown as `text/markdown; charset=utf-8` (`Vary: Accept`, `no-cache` as today), overriding decision 13's "never markdown content" for the not-found case. Its `/markdown/404.md` copy exists by the ordinary mirror rule.
5. **`PageData` shrinks to `page | invalid`.** A missing or malformed `#page-data` is `invalid`; the `not-found` kind, `<NotFound>` and `<InvalidPage>` are deleted. The server always embeds the **Not-found document**'s page data on unknown URLs.
6. **The client stays unaware of 404 status.** No flag in the **Page artifact** or page data: the typed pathname is the **Route** — statusline, **Notice** rule and the **Visitor**'s top-row key all behave as on any page.
7. **A top-level error boundary in `main.tsx`.** A Redact class error boundary wraps `<App>`, catching render and lifecycle errors from **App**/**Grid** plus the `invalid` **PageData** case.
8. **The fallback is grid-free.** It renders a static `<main>` — a message and a link home — styled from the root palette variables, and reports the caught error with `console.error`. It does not render the **Not-found document**: the **Grid** is the likely crasher, and a fallback that throws again has no boundary above it.
9. **Listener throws are out of scope.** A throw inside `grid-runtime`'s listeners, a `dispatch` reducer or a **Grid effect** callback stays uncaught and reaches only the console; no crash channel is added to **Grid state**.
10. **The server's 500 stays bare.** `server.ts` keeps logging and answering an empty 500; the boundary is client-only, and the pre-render `missing #root` throw in `main.tsx` is outside it.
11. **Reversals recorded, superseded docs untouched.** Decision 11 ("no `content/404.md` convention, built-in default page"), decision 13's "never markdown content", the site-header spec's "The 404 page has no **Document**" carve-out and the screen-reader spec's assumption that the 404 has no **Screen-reader document** are superseded by this spec and stay as the record. No ADR: switching back is deleting a file and restoring the built-in page.

## Testing Decisions

- The server's not-found suite asserts the full filled shell for a browser and the **Not-found document**'s markdown for `Accept: text/markdown`, both at HTTP 404, and asserts the shell fill is the same one a page produces.
- The content-build suite asserts the build fails when `content/404.md` is absent and that the file goes through the same header, tab and link checks as any other content file.
- The client's page-data suite shrinks to the `page | invalid` cases; the missing-script case is `invalid`.
- The error boundary is driven by throwing inside a child and asserting the static fallback renders, with no `<Grid>`.

## Out of Scope

- Any flag telling the client the URL missed, and any normalising of the **Route** to `/404`.
- A server-side error boundary, or an error page for the server's 500.
- Catching listener, reducer or **Grid effect** throws in the boundary.
- A `noindex` or any other crawler directive for unknown URLs.
- Any change to `/404`'s own status, to the trailing-slash redirect, or to the duplicate-**Route** rule.

## Further Notes

- The glossary gains **Not-found document** and **Route** is reworded: one source file now serves many URLs.
- `renderNotFoundShell`, `NOT_FOUND` and the 404 carve-out in the shell tests all leave with the change; `renderShell` becomes the single shell fill.
