# Link model and `gf`

Type: grilling
Status: resolved

## Question

What is a link target, and exactly what does `gf` do?

Decide: what makes a link run (every char whose metadata carries a target — in verbatim source the `[`, `]`, `(` and `)` glyphs too); whether `gf` resolves from anywhere in the run; what happens per link kind — internal `.md` link rewritten to a route at build and navigated via the History API plus a page-data fetch (or a full page load?), external `http(s)` link (new tab? `window.open`?), same-document `#anchor` (in scope or not?), a route that doesn't exist, and a cell with no link; whether the build validates link targets and how it reports a missing one.

## Answer

**Link run.** Every char of the link's source span — `[`, label, `]`, `(`, URL, `)` — carries the same resolved target in its `link` metadata; `gf` and a mouse click resolve from any cell in the run.

**Targets.** An internal `.md` link is rewritten at build to its route (e.g. `/about`); an external `http(s)` URL is kept verbatim. Anchor-only links (`[x](#section)`) get no target (fog).

**Navigation.** Internal: same tab, `window.location.assign(route)` — a full server navigation (client-side swap and page transitions are fog). External: new tab via `window.open(url, "_blank", "noopener")`, leaving the grid and Cursor untouched.

**Failures.** A cell with no target → `no link under cursor`; an internal route that does not resolve at runtime → `unknown route: /x` (ticket-09 message row).

**Validation.** The build resolves every internal `.md` link against the route table and fails (non-zero exit, error naming the source file and target) on a missing one.
