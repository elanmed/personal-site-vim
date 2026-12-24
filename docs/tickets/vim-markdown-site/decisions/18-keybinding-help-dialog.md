# Keybinding help dialog

Type: grilling
Status: resolved

## Question

What is the help dialog that explains the keybindings, and how is it opened, shown and closed?

It opens automatically on the first visit (a `localStorage` flag records that it has been shown) and can be reopened by key. Decide: the reopen key — the user suggested `g?` (`?` is vim's backward search, which is out of v1 scope, so it is free); what it shows (the full core key set — `h j k l w b e 0 ^ $ gg G`, Ctrl-D/Ctrl-U, `gf`, `<Space>t` — each with a one-line description, generated from the same keymap table the key handler dispatches on); how it is rendered (a dialog element styled from the palette over the grid, or built out of Cells); whether it is modal (blocks motions, scroll-end snapping and the toggle while open); and how it closes (`q`, `Esc`, any key).

## Answer

**When it opens.** Automatically on the first visit; a `localStorage` flag (written when the dialog is first **closed**, not when it opens) records that the reader has seen it, so a reload mid-read shows it again and it never auto-opens twice. `?` reopens it any time afterwards.

**Content.** Rendered from the keymap table the key handler dispatches on — one entry per binding (`keys`, `action`, `description`) — so help cannot drift from behaviour. Grouped: move (`h j k l`), word (`w b e`), line (`0 ^ $ gg G`), scroll (`Ctrl-D`/`Ctrl-U`), links (`gf`), app (`<Space>t`, `?`, `q`/`Esc`). Each binding has a one-line description.

**Rendering.** A native `<dialog>` element opened with `showModal()`, styled from the root palette CSS variables (it follows `<Space>t`), two text columns: keys, description.

**Modal.** While open the grid is inert: only the close keys are read — no motions, no scroll, no scroll-end snapping, no `<Space>t`; the scroll container does not scroll. Native modal inertness covers the pointer.

**Closing.** `q`, `Esc`, `?` (toggle), and a click on the backdrop close it; every other key is ignored, so a stray keypress cannot dismiss it. On close focus returns to the grid and any pending state is cleared.
