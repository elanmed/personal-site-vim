# 04: the wrap break point gets a name

**What to build:** in `src/client/geometry.ts`, the wrap's rule — the last space inside the chunk, else the chunk's end — as one function of the chunk and the columns, so the `-1` test and the `+ 1` stop sitting in the wrap loop, and every **MdRow** wraps into the same **ScreenRows** as before.

**Blocked by:** None (can start immediately)

- [ ] One function answers the column a chunk breaks at: past the last space in it, else the chunk's width
- [ ] `wrap` calls it and no `-1` test remains in the loop
- [ ] `geometry.test.ts` covers a chunk with a space, a chunk with none and a chunk ending in a space
