# 15: Find highlight keeps the cell's own weight and slant

**What to build:** a pending **Find** recolours the rest of its **MdRow** without changing any cell's weight or slant. A **markup.strong** **MdCell** stays bold under a **Find highlight**, an **markup.italic** one stays italic, and a plain one stays plain — the rank only overrides colour. `[data-find-rank]` in `index.html` stops forcing `font-weight: 400` and `font-style: normal`, leaving the cell's own [data-group] rule to win those two properties.

**Blocked by:** None (can start immediately)

- [ ] pressing `f`, `t`, `F` or `T` tints the row by rank without turning bold cells plain or italic cells upright
- [ ] a not-bold, not-italic cell is still not-bold and not-italic under a rank
- [ ] `e2e/grid.spec.ts` covers a pending find over a **markup.strong** cell
