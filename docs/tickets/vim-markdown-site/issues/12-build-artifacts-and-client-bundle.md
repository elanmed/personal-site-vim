# Build artifacts and the client bundle

Type: grilling
Status: open

## Question

What does the build script emit, and how is the client bundled?

Decide: the artifacts and their location (`dist/`?) — one page-data JSON per route, a manifest, the HTML shell, CSS, the client script, and copies of the source `.md` if the SEO responses read them from there; the shape of a page artifact (the `Document` alone, or with route/link refs); how Vite builds the client (React + TanStack Redact via `@tanstack/redact/vite`, which feature flags or `nano` preset) and where it emits; whether the markdown parse runs as a Vite plugin or a separate build script; what the server serves statically; and the dev loop (Vite dev server? `node --watch`? rebuild on change?).
