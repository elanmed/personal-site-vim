# Alias keys

Type: grilling Blocked by: 25

## Question

Do `gj`/`gk` and `g0`/`g$` become bindings of their own, and can `0`/`$` be flipped to vim's logical-line meanings?

## Answer

`gj`/`gk` bind as listed aliases of `j`/`k`, replacing the accident of the unmatched-`g` fallback that already made `gj` behave as `j`. `g0`/`g$` bind as listed aliases of `0`/`$`: our `0`/`$` already end the **ScreenRow**, which is vim's `g0`/`g$` job, so no behaviour changes and `0`/`$`/`^` keep their spec meanings rather than being flipped to vim's logical-line ends.

**Record**: the alias bullet in spec §12.2 and the group listings in §16.2.

