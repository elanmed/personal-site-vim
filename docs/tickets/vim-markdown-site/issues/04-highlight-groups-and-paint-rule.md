# 04: Highlight groups and the paint rule

Status: resolved
Blocked by: 03

## What to build

The repo-owned highlight queries for both grammars, the 15-group vocabulary they capture into, the paint rule that resolves overlapping captures, and the dark palette CSS so the groups are visible in the grid.

## Acceptance criteria

- [x] capture names are the group names, no alias layer; the 15 groups of the spec vocabulary are what the queries emit (§4.3–4.4)
- [x] paint order is block pass then inline pass, largest span first and smallest last, equal spans broken by the later pattern in the `.scm`, one group per char (§4.5)
- [x] out-of-scope constructs (tables, footnotes, strikethrough, images, HTML) keep their source chars in `text` (§3.2, §4.4)
- [x] the dark palette is one CSS-variable block keyed by group name, with `Cursor` and `StatusLine` included (§15.1–15.2)
- [x] node tests pin the group of every v1 construct, including a nested-capture case and a same-span tie-break (§19.2)

## Comments

- Queries live as TypeScript string modules (`src/server/queries/highlights.ts`, `inline-highlights.ts`) rather than `.scm` files so the node tests exercise the real queries without reading the filesystem; pattern order still drives the same-span tie-break (§4.5).
- Autolinks stay in `text`: §3.2 lists them out of v1 scope, which overrides §4.4's dormant autolink clauses.
- The light palette block is ticket 09; this ticket lands `[data-theme="dark"]` only.
