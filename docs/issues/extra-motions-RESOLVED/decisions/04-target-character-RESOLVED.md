# Target character

Type: grilling Blocked by: 03

## Question

Which cells can a **Find** target, and what happens when the argument key cannot name a character?

## Answer

The argument is the pressed key's single character, matched exactly and case-sensitively against each **MdCell**'s `ch` — so `fT` is a Shift-t target, `f ` targets the next blank, and `f[` the next link bracket. Blanks and markup glyphs are legitimate targets.

A press whose label is not one character (`Ctrl-D`, `ArrowDown`, `Enter`, `Esc`) cancels the pending find: the cursor stays, the pending sequence clears, and no message is shown. Modifier-only presses (`Shift`, `Control`, …) were already ignored before resolution, so the find stays pending through them.

