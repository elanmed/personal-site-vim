# 01: Tree-sitter core 0.25, markdown parse still green

**What to build:** The repo pins `tree-sitter@0.25` instead of `0.21.1`, and every page still renders exactly as it does today — the markdown grammar at its current version parses the same tree, the same groups paint, and no **MdCell** changes.

**Blocked by:** None (can start immediately)

- [x] `tree-sitter` resolves to 0.25 and the markdown grammar stays at its current version
- [x] The full test suite, lint, types and build pass with the markdown tests unmodified
- [x] A fenced code block still paints its content `markup.raw`, recorded in the spec if the markdown grammar needed any change to keep it working
- [x] If the markdown parse cannot be kept working under 0.25, that finding is recorded in the spec and the ticket stops rather than working around it

## Comments

- Bumped `tree-sitter` to `^0.25.1` (resolves to 0.25.1); `@tree-sitter-grammars/tree-sitter-markdown` stays at 0.3.2 and its declared peer `^0.21.1` is left as-is. The markdown grammar needed no change — all 794 tests pass with the markdown tests unmodified, including the fenced code block painting `markup.raw`; lint, types, prettier-check and build are green.

