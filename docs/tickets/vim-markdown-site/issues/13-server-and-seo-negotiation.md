# Server request handling and SEO negotiation

Type: grilling
Status: open

## Question

How does the server answer a request, and when does it return raw markdown?

`node:http`, no framework, serving the Vite build output and the page-data artifacts. Decide: route matching on the request path (trailing slash, percent-encoding), and what unknown paths return (404 for browsers and crawlers alike?); the crawler user-agent list (which bots: `googlebot`, `bingbot`, `duckduckbot`, `applebot`, …) and the `Accept: text/markdown` clause; precedence when both match; response headers both ways (`Content-Type`, `Vary`, caching); and whether the raw response is the source `.md` byte-for-byte or normalized text.
