# Find misses

Type: grilling Blocked by: 03

## Question

What happens when a **Find** or a repeat finds nothing?

## Answer

The cursor stays put and the status row shows a failure message in the decision 09 style — failures only, plain lowercase, replacing the whole row until the next key:

- `no "z" on line` — a find or repeat with no match ahead. The character is quoted so a blank target reads (`no " " on line`);
- `no previous find` — `;` or `,` before any `f`/`t`/`F`/`T`.

A miss never wraps to the other end of the **MdRow**.

