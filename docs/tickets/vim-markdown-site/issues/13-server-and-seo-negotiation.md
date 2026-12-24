# Server request handling and SEO negotiation

Type: grilling
Status: resolved

## Question

How does the server answer a request, and when does it return raw markdown?

`node:http`, no framework, serving the Vite build output and the page-data artifacts. Decide: route matching on the request path (trailing slash, percent-encoding), and what unknown paths return (404 for browsers and crawlers alike?); the crawler user-agent list (which bots: `googlebot`, `bingbot`, `duckduckbot`, `applebot`, …) and the `Accept: text/markdown` clause; precedence when both match; response headers both ways (`Content-Type`, `Vary`, caching); and whether the raw response is the source `.md` byte-for-byte or normalized text.

## Answer

**Path matching.** Take `new URL(...).pathname`; percent-decode it; a trailing slash on any path except `/` gets a 308 redirect to the slashless form; then match the decoded pathname against `URLPattern` objects built from the route table (`new URLPattern({ pathname: route })`) — exact match, query ignored. Anything else is unknown.

**Unknown paths.** HTTP 404 either way: the app shell with no `#page-data` (so the built-in not-found page renders) for browsers, and plain-text `not found` when `text/markdown` was negotiated; never markdown content.

**Markdown negotiation.** Raw markdown only when the `Accept` header lists `text/markdown` with q>0 — no user-agent sniffing; everyone else gets the HTML shell. Both checked only on known routes.

**Raw body.** The untouched source `.md` file, byte-for-byte (ticket 03).

**Raw markdown URLs.** `/markdown/*` serves the matching file from `dist/markdown/` statically (e.g. `/markdown/about.md`, `/markdown/index.md` for `/`) as `text/plain; charset=utf-8` so browsers display it, with `Cache-Control: no-cache`; missing files follow the unknown-path 404 rule. These are the targets of ticket 14's `<noscript>` redirect; the `Accept: text/markdown` route responses above are unchanged.

**Headers and caching.** HTML `text/html; charset=utf-8`; markdown `text/markdown; charset=utf-8`; both route responses `Vary: Accept`; `Cache-Control: no-cache` on HTML/markdown; hashed `/assets/*` immutable (`public, max-age=31536000, immutable`).
