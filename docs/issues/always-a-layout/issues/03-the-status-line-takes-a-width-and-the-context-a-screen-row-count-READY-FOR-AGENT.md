# 03: the status line takes a width and the context a ScreenRow count

**What to build:** the two modules that took "no layout yet" as a nullable argument reading the layout instead: `selectStatusText` takes its width as a number, and `gridContext` refuses a context for want of **ScreenRows** rather than for want of a geometry. `restoreScroll`'s guard loses its layout term.

**Blocked by:** 02

- [ ] `selectStatusText` takes `cols: number`; `trimmedRoute`'s budget is a number and loses its `null` arm
- [ ] `gridContext` answers `null` when the layout has no **ScreenRows**, and a context otherwise
- [ ] `restoreScroll` refuses on the **ScreenRows** it already checks, and its guard has no layout term
- [ ] Tests assert the status text at width 0 — the route trimmed away, the suffix kept — and the context refused for an empty layout
- [ ] The tests that pinned the nullable width and the null geometry are replaced, not layered
