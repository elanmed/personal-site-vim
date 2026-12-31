# 02: the ScreenRow of a position

**What to build:** in `src/client/cursor.ts`, the search that answers the **ScreenRow** holding an **MdPosition** landing on the last **ScreenRow** when the position is past it, so the ternary that did the landing folds into the search; and an assertion where there are no **ScreenRows** to land on.

**Blocked by:** None (can start immediately)

- [ ] The search answers the last **ScreenRow** whose **MdRow** matches and whose column is at or before the position's, and lands on the last **ScreenRow** when the position is past it
- [ ] `screenRowOfPosition`'s ternary is gone — its callers read the search's answer
- [ ] A grid with no **ScreenRows** trips `assertAtRuntime` rather than answering `-1`
- [ ] `cursor.test.ts` covers `toScreenCursor` for a cursor in the last **MdRow** and `restoredScrollTop` for a top position past the last **ScreenRow**
