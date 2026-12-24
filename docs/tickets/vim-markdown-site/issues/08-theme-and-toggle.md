# Two palettes and the theme toggle

Type: grilling
Status: resolved
Blocked by: 02

## Question

What are the dark and light palettes, and how does the toggle work?

Decide: the dark CSS-variable block — port the user's nvim `colorscheme.lua` (palette + `markdownH1..H6`, `@markup.*`, `@text.*`, `Normal`, `Cursor`, `StatusLine`, `NonText`) onto the group names from ticket 02; the light palette (no light scheme exists in their nvim config, so it gets designed — which colours for which groups); the default theme and whether first visit follows `prefers-color-scheme`; the `<leader>` chord that toggles it (`<Space>` is the user's leader); where the choice persists (`localStorage`?); and that toggling flips a root class/attribute with no re-render.

## Answer

**Both palettes are base16 slot maps**, the same slot for the same group in each. Dark = base16 Tomorrow Night (`base00 #1d1f21`, `base01 #282a2e`, `base02 #373b41`, `base03 #969896`, `base04 #b4b7b4`, `base05 #c5c8c6`, `base08 #cc6666`, `base09 #de935f`, `base0A #f0c674`, `base0B #b5bd68`, `base0C #8abeb7`, `base0D #81a2be`, `base0E #b294bb`, `base0F #a3685a`); light = base16 Tomorrow (`base00 #ffffff`, `base01 #e0e0e0`, `base02 #c5c8c6`, `base03 #b4b7b4`, `base04 #969896`, `base05 #373b41`, `base08 #c82829`, `base09 #f5871f`, `base0A #eab700`, `base0B #718c00`, `base0C #3e999f`, `base0D #4271ae`, `base0E #8959a8`, `base0F #a3685a`). Reference palettes ship with `RRethy/nvim-base16` (`colorscheme base16-tomorrow-night` / `base16-tomorrow`) and `tinted-theming/tinted-vim`.

**Slot map (identical in both palettes).**

- `text` (Normal): `base05` on `base00`
- `markup.heading.1` … `.6`: `base09`, `base0A`, `base0B`, `base0C`, `base0D`, `base0F`
- `markup.strong`: bold, colour inherited; `markup.italic`: italic, colour inherited
- `markup.raw`: `base0B`
- `punctuation.delimiter`: `base0F`
- `punctuation.special`, `markup.quote`: `base03` (same slot in both palettes, accepted knowingly)
- `markup.list`: `base0D`
- `markup.link.label`: `base0A`; `markup.link.url`: `base0C`
- `Cursor`: `base05` on `base00`; `StatusLine`: `base05` on `base01`

One CSS-variable block per Highlight group, one block per palette.

**Default.** First visit follows `prefers-color-scheme: light` → light palette, otherwise dark. An explicit toggle choice wins on every later visit. The resolved theme is set as `data-theme` on the root element by an inline snippet in `index.html` before first paint — no wrong-palette flash.

**Persistence.** `localStorage` key `theme`, value `dark` or `light`; the key absent means "follow the system". No cookie, no server involvement.

**Toggle.** `<Space>t`: `<Space>` enters a leader-pending state; `t` toggles the theme, any other second key cancels both (the key is consumed, not re-dispatched). The toggle flips `data-theme` on the root element between `dark` and `light`, writes `localStorage.theme`, and triggers no React re-render — the palette is pure CSS, so the repaint is the browser's.
