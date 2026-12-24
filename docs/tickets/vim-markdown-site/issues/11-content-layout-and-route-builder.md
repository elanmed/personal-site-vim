# Content layout and the route builder

Type: grilling
Status: open

## Question

Where do markdown files live, and how does `index.ts` turn them into routes?

Decide: the directory layout (`content/`? nested dirs?); the route function (`content/about.md` → `/about`, `content/index.md` → `/`, nested `index.md` → its directory, trailing slashes?); how `index.ts` enumerates the files — a static import list, or directory reading at build time (native TS has no glob import); validation (duplicate routes, casing); what happens to non-markdown assets; and what the 404 route is (a special file or a built-in default page).
