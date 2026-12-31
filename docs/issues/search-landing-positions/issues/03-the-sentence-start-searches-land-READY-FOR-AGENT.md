# 03: the Sentence start searches land

**What to build:** in `src/client/cursor.ts`, the **Sentence** start lookup read as what it is — `starts[current + 1]`, where `-1` is the offset — so `sentenceForward` loses the branch that reads as two cases, and `sentenceBack` reads the same lookup. `(` and `)` land on the same **MdPosition**s as before.

**Blocked by:** None (can start immediately)

- [ ] `sentenceForward` reads the next **Sentence** start directly, keeping the document-end clamp for a position past the last **Sentence**
- [ ] `sentenceBack` reads the same lookup and keeps its own early landing
- [ ] Neither function's `-1` leaves the lookup
- [ ] `cursor.test.ts` covers `(` forward from before the first **Sentence** start and `)` back from before it, asserting the landed **MdCursor**
