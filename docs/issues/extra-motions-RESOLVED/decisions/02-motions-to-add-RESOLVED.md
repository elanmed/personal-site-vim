# Motions to add

Type: grilling Blocked by: 01

## Question

Alongside `f`/`t`, which other vim normal-mode motions belong in this reader now?

## Answer

Nine bindings, all reusing definitions the model already has:

- **`f` / `t` / `F` / `T`** — the character finds;
- **`;` / `,`** — repeat the last find, forward and reversed;
- **`{` / `}`** — hop to the previous/next blank **MdRow** (a **Paragraph** boundary);
- **`Ctrl-F` / `Ctrl-B`** — a full page, complementing `Ctrl-D`/`Ctrl-U`;
- **`ge`** — back to the last char of the previous **Word** (the existing **Word** definition, no new classes).

**Parked** (each cheap, none needed now): `%` (matching bracket), `(`/`)` (sentence — vim's rule is fiddly), `W`/`B`/`E` (vim WORD — needs a second word class), `H`/`M`/`L`, `+`/`-`/`Enter`, `|`, `zt`/`zz`/`zb`. **Search** (`/`, `*`, `n`/`N`) stays fog.

**Deliberately not done.** No ADR: an additive list, reversible by deleting entries.

