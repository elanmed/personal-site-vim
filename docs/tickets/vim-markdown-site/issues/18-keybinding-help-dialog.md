# Keybinding help dialog

Type: grilling
Status: open

## Question

What is the help dialog that explains the keybindings, and how is it opened, shown and closed?

Decide: the trigger key — the user suggested `g?` (`?` is vim's backward search, which is out of v1 scope, so it is free); whether it opens automatically on start (every visit, or first visit only, remembered in `localStorage`) or only on the key; what it shows (the full core key set — `h j k l w b e 0 ^ $ gg G`, Ctrl-D/Ctrl-U, `gf`, `<Space>t` — each with a one-line description, generated from the same keymap table the key handler dispatches on); how it is rendered (a dialog element styled from the palette over the grid, or built out of Cells); whether it is modal (blocks motions, scroll-end snapping and the toggle while open); and how it closes (`q`, `Esc`, any key).
