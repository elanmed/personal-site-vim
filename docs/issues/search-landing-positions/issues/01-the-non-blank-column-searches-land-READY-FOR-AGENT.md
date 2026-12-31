# 01: the non-blank column searches land

**What to build:** in `src/client/cursor.ts`, one internal function that turns a found column, or `-1`, into the column a motion lands on, and the three column searches calling it — the first and last non-blank columns of an **MdRow** and the first non-blank column of a **ScreenRow**. No motion lands anywhere new.

**Blocked by:** None (can start immediately)

- [ ] One internal landing function takes a found column (or `-1`) and the row's landing and answers the column to use
- [ ] `firstNonBlank`, `lastNonBlank` and `firstNonBlankScreenCol` call it; none of the three returns `-1`
- [ ] An all-blank **MdRow** still lands on its last column, and an all-blank **ScreenRow** on column 0
- [ ] `cursor.test.ts` covers an all-blank **MdRow** for `line-first-non-blank` and `line-last-non-blank`, asserting the landed **MdCol**
