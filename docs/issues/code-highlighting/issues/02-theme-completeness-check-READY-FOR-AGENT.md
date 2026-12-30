# 02: Theme completeness check for the highlight-group vocabulary

**What to build:** A node-tier test that fails whenever a **Highlight group** in the vocabulary has no colour in one of the two palettes — read from the page shell through `fsDeps` — so that a group added without a colour cannot render invisible. It lands green on the current fifteen groups and catches the eight code groups the later tickets add.

**Blocked by:** None (can start immediately)

- [ ] Every group name in the vocabulary is asserted to have a colour declaration in both the dark and the light palette
- [ ] Each declaration is asserted to reference a palette variable defined in that same palette
- [ ] Removing one declaration from the page shell (via the test's seeded shell) turns the test red
- [ ] No behaviour changes outside the new test
