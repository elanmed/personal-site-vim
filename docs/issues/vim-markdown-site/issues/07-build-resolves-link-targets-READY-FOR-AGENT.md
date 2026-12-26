# 07: Build resolves link targets

Blocked by: None (can start immediately)

## What to build

The content build resolving every link in the source to a route, and stamping the resolved target on every Char of the link's source span so the grid carries it.

- [ ] build rewrites relative `.md` destinations to routes, keeps `http(s)` verbatim, gives anchor-only links no target, and fails on an internal target that does not resolve, naming the file and target (§14.2, §14.4)
- [ ] every char of a link span (`[`, label, `]`, `(`, destination, `)`) carries the resolved target, so `gf` resolves from any cell in the run (§14.1)
- [ ] node tests cover link resolution and the build failure (§19.2)
