# 02: Theme completeness check for the highlight-group vocabulary

**What to build:** A node-tier test that fails whenever a **Highlight group** in the vocabulary has no colour in one of the two palettes — read from the page shell through `fsDeps` — so that a group added without a colour cannot render invisible. It lands green on the current fifteen groups and catches the eight code groups the later tickets add.

**Blocked by:** None (can start immediately)

- [x] Every group name in the vocabulary is asserted to have a colour declaration in both the dark and the light palette
- [x] Each declaration is asserted to reference a palette variable defined in that same palette
- [x] Removing one declaration from the page shell (via the test's seeded shell) turns the test red
- [x] No behaviour changes outside the new test

## Comments

- The check lives in `src/server/shell.test.ts` under `describe("#readShell")`: it seeds the theme half of the page shell into `testFs`, calls `readShell()`, parses the shell's `<style>` blocks and reports any **Highlight group** in `groupNameSchema.options` with no `[data-group="..."]` `color:` declaration, or whose declaration's `var(--x)` is undefined in the dark or the light palette. Two cases break the seeded shell (a missing group rule, a dropped dark-palette declaration) and assert the report, proving the check turns red.
- `Cursor`, `markup.strong` and `markup.italic` are exempt, so the check lands green on the current fifteen colour-carrying groups: strong and italic set weight and slant only, and the cursor's colour comes from the shared `[data-group][data-cursor]` rule, not a per-group one.
- Known gap, for the author to decide on: `THEME_SHELL` is a copy of `index.html`'s theme CSS, because AGENTS.md forbids tests touching the real filesystem, so the fixture cannot be read from `index.html`. The check therefore catches a new vocabulary group with no colour, but not drift between `index.html` and the fixture. Closing that needs the theme CSS to become a module `index.html` is built from, which is beyond this ticket's "no behaviour changes outside the new test".

