# Find highlight ranks

Type: grilling Blocked by: 13

## Question

Which cells carry a rank, and how does a rank count?

## Answer

Every **MdCell** beyond the **MdCursor** — blanks and markup glyphs included, since both are legitimate **Find** targets (decision 04).

A cell's rank is how many times its `ch` has occurred from the **MdCursor** outward in the search direction, counting that cell: the first `e` ahead is rank 1, the second rank 2, the third rank 3, the fourth and beyond dimmed. Ranks are counted per character, so the row's `e`s and `a`s each start again at rank 1.

Going backward (`F`/`T`) the count runs outward leftwards, so the nearest match behind the cursor is rank 1 again — the "nearest match is rank 1" invariant holds in both directions.

