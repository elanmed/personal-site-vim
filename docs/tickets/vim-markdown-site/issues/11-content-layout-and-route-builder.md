# Content layout and the route builder

Type: grilling
Status: open

## Question

Where do markdown files live, and how does `index.ts` turn them into routes?

Decide: the directory layout (`content/`? nested dirs?); the route function (`content/about.md` → `/about`, `content/index.md` → `/`, nested `index.md` → its directory, trailing slashes?); how the route table is built — a static import list, directory reading at build time, or Vite's `import.meta.glob` (the client is a Vite build; the server is native TS); validation (duplicate routes, casing); what happens to non-markdown assets; and what the 404 route is (a special file or a built-in default page).
