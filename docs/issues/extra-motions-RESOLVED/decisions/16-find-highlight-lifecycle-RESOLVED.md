# Find highlight lifecycle

Type: grilling Blocked by: 13

## Question

When does the **Find highlight** come and go, and where does it live?

## Answer

While the pending key sequence resolves to a **Find** whose target character is still awaited — `f`, `t`, `F` or `T`, with or without a **Count** in front. It vanishes the instant the target key resolves the find, whether it lands, misses or cancels: nothing lingers and no tint is left behind.

It is derived from the pending sequence in **Grid state**, never stored, so it costs no new state and no lifecycle code — and scrolling or reflowing mid-find re-ranks the row for free.

