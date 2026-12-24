# 04: Highlight groups and the paint rule

Status: ready-for-agent
Blocked by: 03

## What to build

The repo-owned highlight queries for both grammars, the 15-group vocabulary they capture into, the paint rule that resolves overlapping captures, and the dark palette CSS so the groups are visible in the grid.

## Acceptance criteria

- [ ] capture names are the group names, no alias layer; the 15 groups of the spec vocabulary are what the queries emit (§4.3–4.4)
- [ ] paint order is block pass then inline pass, largest span first and smallest last, equal spans broken by the later pattern in the `.scm`, one group per char (§4.5)
- [ ] out-of-scope constructs (tables, footnotes, strikethrough, images, HTML) keep their source chars in `text` (§3.2, §4.4)
- [ ] the dark palette is one CSS-variable block keyed by group name, with `Cursor` and `StatusLine` included (§15.1–15.2)
- [ ] node tests pin the group of every v1 construct, including a nested-capture case and a same-span tie-break (§19.2)
