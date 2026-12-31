# 03: the highlighter exposes one entry point

**What to build:** `highlightDocument({ source, blockTree, inlines })` as the highlighter's only entry point, assembling the passes and their order itself. `markdown.ts` calls it instead of building the pass list; `paint`, `captures`, `HighlightCapture` and the query objects stop being exported. The tests that asserted an intermediate capture list move to the entry point or to a pass.

**Blocked by:** 02

- [ ] `markdown.ts` builds no pass list and no longer orders the passes
- [ ] `highlights.ts` exports one entry point and the highlight-group vocabulary it produces, not `paint`, `captures` or the capture type
- [ ] The pass order is stated and documented inside the highlighter
- [ ] Tests that asserted on `paint`'s input or an intermediate capture list are expressed through the entry point or a pass; no whole-row assertion changes
- [ ] A new-pass test shows the cost of adding a pass: one registration line and no caller edit
- [ ] The build, lint, types and the full suite pass

## Comments
