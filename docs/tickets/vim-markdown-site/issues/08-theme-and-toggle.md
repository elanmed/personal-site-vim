# Two palettes and the theme toggle

Type: grilling
Status: open
Blocked by: 02

## Question

What are the dark and light palettes, and how does the toggle work?

Decide: the dark CSS-variable block — port the user's nvim `colorscheme.lua` (palette + `markdownH1..H6`, `@markup.*`, `@text.*`, `Normal`, `Cursor`, `StatusLine`, `NonText`) onto the group names from ticket 02; the light palette (no light scheme exists in their nvim config, so it gets designed — which colours for which groups); the default theme and whether first visit follows `prefers-color-scheme`; the `<leader>` chord that toggles it (`<Space>` is the user's leader); where the choice persists (`localStorage`?); and that toggling flips a root class/attribute with no re-render.
