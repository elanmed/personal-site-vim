# Find counts

Type: grilling Blocked by: 03

## Question

How does a **Count** combine with a **Find**?

## Answer

As with every other counted motion (decision 22): the count repeats the single-step find, and the repetition stops when a step can no longer move. So `2fx` lands on the second `x` ahead, and with only one `x` on the row it lands on that one — never cancelling the whole move, as vim's `E…` does.

`;` and `,` count the same way (`3;` = the third next match of the last find). `{`/`}`, `ge` and `Ctrl-F`/`Ctrl-B` are countable on the same rule.

