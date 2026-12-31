# Spec: Searches land on a position

The domain vocabulary (**Document**, **MdRow**, **MdCell**, **ScreenRow**, **ScreenCell**, **ScreenCursor**, **MdCursor**, **Sentence**, **Word**, **Motion**, **Find**, **Viewport**, **Layout effect**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

Two modules search a row for a cell and say "not found" with the index `-1`: the wrap's last space in `src/client/geometry.ts`, and in `src/client/cursor.ts` the first and last non-blank columns of an **MdRow**, the first non-blank column of a **ScreenRow**, the **ScreenRow** holding an **MdPosition**, and the **Sentence** start at or before a position. Each of the six then re-decides what "not found" means with a ternary at the point it reads the index — land on column 0, on the row's last column, on the last **ScreenRow**, on the first **Sentence**, on the chunk's end.

The convention is thin in both directions. A reader of a motion has to know that `-1` means "none" before the ternary makes sense, and the ternary's fallback belongs to the search, not to the caller. In one place the convention is even invisible: `sentenceForward`'s `current === -1 ? starts[0] : starts[current + 1]` is an identity, since `starts[current + 1]` _is_ `starts[0]` at `current === -1` — the branch exists only because the sentinel's meaning is unstated, and it reads as if the two cases differed.

`cursor.ts` already has the idiom that says this properly: `findMdCursor` answers a **MdCursor** or `null`, so its callers read a result and not a magic number. The rest of the module's searches predate it.

## Solution

Each search returns where the cursor should land — a column, a **ScreenRow**, a **Sentence** start, the wrap's break point — with the fallback stated inside the search. `-1` stops existing as a value that leaves a search in `cursor.ts` and `geometry.ts`. The wrap's break rule gets a name of its own. `sentenceForward` reads the offset its sentinel already was.

No motion lands anywhere new; `cursor.test.ts` and `geometry.test.ts` keep their cases and gain the boundary cases the landings decide.

## User Stories

1. As a developer reading a motion, I want the search it calls to answer a position, so that I do not have to know what `-1` means before the next line makes sense.
2. As a developer adding a motion, I want the fallback to live inside the search, so that a new search cannot leak a sentinel into a caller.
3. As a developer, I want one landing function per module, so that the fallback a row search falls back to is written once.
4. As a developer, I want the wrap rule — the last space in the chunk, else the chunk's end — to be a named function, so that the rule can be read without reading the wrap loop.
5. As a developer, I want a **ScreenRow** search to answer a **ScreenRow**, so that `screenRowOfPosition`'s ternary disappears into the search that produced the `-1`.
6. As a developer, I want a grid with no **ScreenRows** to fail loudly rather than answer `-1`, so that an impossible index cannot travel.
7. As a developer, I want `sentenceForward` to state the offset it already computes, so that the branch that reads as two cases stops existing.
8. As a developer, I want the searches' tests to assert a landed position, so that a test names where the cursor goes and not how the sentinel was decoded.
9. As a visitor, I want every **Motion**, `{`/`}` and every wrap to behave exactly as before.

## Implementation Decisions

1. **A search a motion falls back from returns the landing.** No function in `cursor.ts` or `geometry.ts` hands a caller `-1`.
2. **One landing function per module.** `cursor.ts` gets a single internal function that turns a found column, or its absence (`-1`), into the column to use; `firstNonBlank`, `lastNonBlank` and `firstNonBlankScreenCol` are its only callers. `geometry.ts` keeps the wrap rule in one function of its own.
3. **A blank MdRow lands on its last column.** `firstNonBlank` and `lastNonBlank` keep their names and their fallback (`lastCol`), stated in the search; an all-blank **ScreenRow** lands on column 0, as it does today.
4. **The **ScreenRow** search answers a **ScreenRow**.** `screenRowIndexAt` finds the **ScreenRow** holding a position and lands on the last **ScreenRow** when the position is past it, so the ternary in `screenRowOfPosition` folds in. With no **ScreenRows** there is no position to hold: `assertAtRuntime`, as the module already asserts elsewhere.
5. **`sentenceForward` reads the offset its sentinel already is.** It reads `starts[current + 1]` and keeps the document-end clamp it already applies for a position past the last **Sentence**. `sentenceBack`'s early return stays — it has more to do before it can land — but it reads the same lookup.
6. **The wrap rule gets a name.** The break point of a chunk — the last space inside it, else its end — becomes one function of the chunk and the columns, and `wrap` calls it.
7. **Found-or-not stays `null` where it already is.** `findMdCursor`'s `MdCursor | null` and `findCol`'s `MdCol | null` are untouched: a **Find** genuinely has no landing, and this spec is about the searches that do.
8. **No behavioural change.** Every **Motion** lands on the same **MdCell**, every **MdRow** wraps into the same **ScreenRows**, and `restoredScrollTop` answers the same top **ScreenRow**.
9. **The test surface is unchanged.** `moveMdCursor`, `findMdCursor`, `anchorMdCursor`, `restoredScrollTop`, `toScreenCursor`, `wrap` and `layoutScreenRows` stay the exported surfaces, and their tests stay where they are.

## Testing Decisions

- A good test names a landed position: the **MdCol** an **MdRow** search lands on, the **ScreenRow** a position lands on, the break column a chunk wraps at — asserted with whole-object `deepEqual` where the result is a position, and with the exported surface's result where it is a motion's landing.
- The seams are the existing exports. No search this spec changes is newly exported: its landing is asserted through the motion or the wrap that calls it, so the tests stay on the interface callers already cross.
- The boundary cases are the ones the landings decide: an all-blank **MdRow** for `line-first-non-blank` and `line-last-non-blank`, an all-blank **ScreenRow** for a landing on a **ScreenRow**, a position past the last **ScreenRow** for `restoredScrollTop`, a position before the first **Sentence** for `(` and `)`, and a chunk with no space for the wrap.
- The existing cases for those motions and wraps stay as they are; this spec adds cases rather than re-pinning behaviour.

## Out of Scope

- The **Word**, **WORD**, **Paragraph** and **Find** searches, which already answer a position or `null`.
- `findMdCursor`'s `null` and any change to a **Find**'s target resolution.
- The **ScreenRow** layout, the wrap's outcome, and the geometry arithmetic that decides the columns.
- Any change to a **Grid state** action, a **Grid effect** or a **Layout effect**.

## Further Notes

- Shares `src/client/geometry.ts` with the [always-a-layout effort](../always-a-layout/spec.md), which does not touch `wrap`; the two are independent.
- `sentenceForward`'s identity branch is the clearest evidence that the sentinel never carried information a caller could use: at `current === -1`, `starts[current + 1]` and `starts[0]` are the same element.
