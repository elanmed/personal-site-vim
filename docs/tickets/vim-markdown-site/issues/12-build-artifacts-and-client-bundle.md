# Build artifacts and the client bundle

Type: grilling
Status: open

## Question

What does the build script emit, and how is the client bundled?

Decide: the artifacts and their location (`dist/`?) — one page-data JSON per route, a manifest, the HTML shell, CSS, the client script, and copies of the source `.md` if the SEO responses read them from there; the shape of a page artifact (the `Document` alone, or with route/link refs); the bundler for the client (esbuild? and why not plain ESM); what the server serves statically; and the dev loop (rebuild on change? `node --watch`?).
