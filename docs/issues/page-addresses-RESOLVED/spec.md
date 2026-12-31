# Spec: Page addresses

The domain vocabulary (**Document**, **Page artifact**, **Route**, **Notice**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

A page's **Page artifact** has two addresses — the **Route** its HTML serves at and the URL its raw markdown copy serves at — and the second one is known to three modules, two of which build it by hand.

`page-artifacts.ts` writes the markdown copy to its path (`markdownPathFor`), `page-routes.ts` builds the URL the shell's `noscript` refresh and the negotiated `text/markdown` response point at (`markdownUrlFor`, joining `"/markdown"` and re-running `toMdPath`), and `handler.ts` mounts a static tree at the literal `"/markdown/"` over the same directory. A fourth place, `paths.ts`, holds the directory name as a constant.

The glossary gives one module ownership of the **Route** ↔ artifact mapping. The route half is owned; the markdown half is told three times, so changing the prefix means editing three modules that have no reason to know about each other. Nothing checks that the URL the shell advertises resolves against the mount the router serves: the copy of the literal in `page-routes.ts` and the copy in `handler.ts` simply agree today.

## Solution

The artifact module owns both of a page's addresses: the **Route** it serves at and the URL its markdown copy serves at, computed from the same `relPath` knowledge as `routeFor`. It also declares the mirror — the URL prefix and the directory behind it — so the router mounts what the module declares instead of a literal of its own. `page-routes.ts` and `handler.ts` ask; the `noscript` link, the negotiated markdown response and the static mount cannot drift apart.

No behaviour changes: the same URLs, the same files, the same responses.

## User Stories

1. As a developer, I want one module to answer both "what **Route** does this page serve at" and "what URL does its markdown copy serve at", so that the two addresses sit together.
2. As a developer, I want the URL prefix to be written once, so that changing it is one edit rather than three that must agree.
3. As a developer, I want the router to mount the mirror from what the artifact module declares, so that the advertised URL and the served URL cannot disagree.
4. As a developer, I want a test that reads a page's markdown through the router at the URL the artifact module gives, so that the two copies can never diverge again silently.
5. As a developer reading `page-routes.ts`, I want it to hold page negotiation and nothing about the URL space, so that a route matcher does not own a mapping.
6. As a developer reading `handler.ts`, I want its route table to name the mirror with the prefix it serves, so that the literal is not in two files.
7. As a developer, I want the duplicate-**Route** check and the read/write of both artifact files to stay in the artifact module, as the glossary says.
8. As a reader, I want the `noscript` refresh, the `Accept: text/markdown` response and `GET /markdown/<path>.md` to keep serving exactly what they serve today.
9. As a reader, I want `/markdown/` to keep serving raw copies of the same pages, with the same content types and headers.
10. As a reviewer, I want no change to the **Page artifact** JSON shape or the **Route** rule, so that this is purely about who knows the addresses.
11. As a developer, I want the not-found shell's marker handling untouched, so that a 404 stays a 404.
12. As a developer, I want the static mount to keep its trailing-slash prefix and its `filePrefix` handling, so that `serveStatic` behaves as it does today.

## Implementation Decisions

1. **`markdownUrlFor` moves to `page-artifacts.ts`.** Next to `routeFor`, sharing the same `relPath` → path knowledge, and exported from there.
2. **The mirror is declared once.** The artifact module exports the mirror's prefix and directory as one value — `{ prefix: "/markdown/", dir: MARKDOWN_DIR }` — and the router builds its static matcher and its `filePrefix` from it instead of from a literal.
3. **`page-routes.ts` keeps negotiation.** It asks the artifact module for the markdown URL and does not construct one; `markdownUrlFor` leaves the module.
4. **Nothing about the artifact shape changes.** The page JSON, the markdown copy's two trailing newlines, the mirroring of source paths and the duplicate-**Route** rule all stay as they are.
5. **`paths.ts` keeps the directory constants.** `MARKDOWN_DIR` stays the directory; the URL prefix is the artifact module's, since it is an address rather than a path.
6. **The content negotiation is unchanged.** `Accept: text/markdown` still returns the raw copy with `text/markdown; charset=utf-8`; the `noscript` refresh still points at the same URL; the static route's content type and `no-cache` headers stay as they are.
7. **One agreeing test.** A test reads a page's markdown through the router at the URL the artifact module gives and asserts the body, so the advertised URL and the mounted prefix are checked against each other rather than against two literals.

## Testing Decisions

- A good test drives the seam the two halves meet at: the URL the artifact module produces, requested from the router. Asserting the URL against a string literal would re-introduce the second copy this spec removes.
- The existing `page-artifacts.test.ts`, `page-routes.test.ts` and `handler.test.ts` suites stay and keep their cases; the URL and mount cases move next to each other in the mirror test.
- The shell test that asserts the `noscript` refresh keeps asserting the exact URL a page advertises, which is now the artifact module's answer.

## Out of Scope

- Changing the URL space: no new prefix, no pretty `.md` alias, no redirects.
- A per-page markdown URL that differs from the mirror's prefix.
- The **Route** rule, the duplicate-**Route** rule, or the artifact JSON shape.
- Serving markdown from a directory other than `dist/markdown/`.
- Public files' addresses, which are resolved by the link resolver rather than the artifact module.

## Further Notes

- The glossary's **Page artifact** entry already says one module owns "the **Route** ↔ artifact mapping, the duplicate-**Route** rule, and reading and writing both files"; this spec adds the address of the markdown half of that artifact.
- Content: one moved function, one declared mirror, one agreeing test. Two tickets, both small.
