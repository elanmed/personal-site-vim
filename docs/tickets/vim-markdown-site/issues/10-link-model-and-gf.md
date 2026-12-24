# Link model and `gf`

Type: grilling
Status: open

## Question

What is a link target, and exactly what does `gf` do?

Decide: what makes a link run (every char whose metadata carries a target — in verbatim source the `[`, `]`, `(` and `)` glyphs too); whether `gf` resolves from anywhere in the run; what happens per link kind — internal `.md` link rewritten to a route at build and navigated via the History API plus a page-data fetch (or a full page load?), external `http(s)` link (new tab? `window.open`?), same-document `#anchor` (in scope or not?), a route that doesn't exist, and a cell with no link; whether the build validates link targets and how it reports a missing one.
