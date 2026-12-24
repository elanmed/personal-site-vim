# Content layout and the route builder

Type: grilling
Status: resolved

## Question

Where do markdown files live, and how does `index.ts` turn them into routes?

Decide: the directory layout (`content/`? nested dirs?); the route function (`content/about.md` → `/about`, `content/index.md` → `/`, nested `index.md` → its directory, trailing slashes?); how the route table is built — a static import list, directory reading at build time, or Vite's `import.meta.glob` (the client is a Vite build; the server is native TS); validation (duplicate routes, casing); what happens to non-markdown assets; and what the 404 route is (a special file or a built-in default page).

## Answer

**Layout and routes.** Markdown lives in `content/`, nested directories allowed. `content/index.md` → `/`, `content/about.md` → `/about`, `content/blog/index.md` → `/blog`, `content/blog/post.md` → `/blog/post`. No trailing slashes; routes are lowercase ASCII.

**Route table.** Built by walking `content/` in the Node build script at build time (no static import list, no `import.meta.glob`, no runtime `.md` walking, no client route table). The server derives its own table by walking `dist/` at startup. No manifest artifact.

**Validation.** Two content files mapping to the same route (e.g. `about.md` + `about/index.md`) or any uppercase letter in a content path segment fail the build, naming the offending files.

**Non-markdown files.** Any non-`.md` file in `content/` fails the build; static assets live in Vite's `public/`.

**404.** Built-in default page rendered by the app shell; no `content/404.md` convention (it would just be a normal `/404`). Server 404 status and negotiation are ticket 13's.
