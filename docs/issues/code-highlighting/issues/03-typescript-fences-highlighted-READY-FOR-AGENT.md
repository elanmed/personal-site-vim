# 03: tsx, ts and js fences highlight end to end

**What to build:** A fenced code block whose **Fence language** is `tsx`, `ts`, `js`, `typescript`, `javascript` or `jsx` paints its tokens into the eight code **Highlight groups** on a `text` base, in both themes — the whole vertical path: vocabulary, palette, grammar, query, lookup and the third paint pass. Unlabelled, unsupported (`vim`, `txt`, unknown) fences, inline code spans, the fence lines and the info string render exactly as they do today.

**Blocked by:** 01, 02

- [ ] The eight code groups are in the closed vocabulary and coloured in both palettes, with the dark and light hexes from the spec
- [ ] The fence-language lookup is a pure function covering every alias in the spec, case-insensitively, first word only, and absent/unknown
- [ ] A `tsx` fence paints keywords, strings, comments, numbers, functions, types, operators and brackets among the eight groups
- [ ] Whitespace and unclaimed characters in a highlighted fence paint `text`; a fence with a syntax error degrades to partly-coloured, not blank
- [ ] The fences stay `punctuation.delimiter` and the info string stays `markup.raw`
- [ ] A fence with an absent, unknown or unsupported fence language is wholly `markup.raw`, as is an inline code span
- [ ] Every language query emits only the eight code group names; a capture outside the vocabulary fails
- [ ] Ticket 02's theme completeness check passes with the new groups

