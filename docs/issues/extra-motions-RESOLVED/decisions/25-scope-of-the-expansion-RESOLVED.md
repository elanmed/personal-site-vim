# Scope of the expansion

Type: grilling Blocked by: 24

## Question

Which of the motions left parked join the keymap now?

## Answer

Eighteen bindings in four families:

- **sentence** — `(` and `)`;
- **row addresses** — `+`, `-`, `Enter`, `g_`;
- **scroll** — `zt`/`zz`/`zb`, `z<CR>`/`z.`/`z-`, `Space`/`Backspace`;
- **alias keys** — `gj`/`gk` for `j`/`k`, `g0`/`g$` for `0`/`$`.

**Still parked** — `%`, `|`, `Ctrl-E`/`Ctrl-Y`. **Out** — the stateful group: marks, the jump list and `g;`/`g,` need stored state the model has none of. **Search** stays fog.

**Deliberately not done.** No ADR: an additive list, reversible by deleting entries.

