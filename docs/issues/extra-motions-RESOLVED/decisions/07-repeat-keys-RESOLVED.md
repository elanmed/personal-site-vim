# Repeat keys

Type: grilling Blocked by: 02

## Question

What do `;` and `,` remember, and where does that memory live?

## Answer

Vim's rule: every `f`/`t`/`F`/`T` sets the **Last find** — the character, the direction and whether it stops on the target or just short of it — `;` repeats it as-is, and `,` repeats it with the direction reversed (`fo` then `,` behaves as `Fo`).

The **Last find** lives in **Grid state** beside the pending key sequence, so it is not persisted: a reload or a navigation forgets it. A stray count in front of anything that cannot use one still drops (decision 22).

