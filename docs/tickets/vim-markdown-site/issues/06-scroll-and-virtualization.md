# Scroll offset and row virtualization

Type: grilling
Status: resolved
Blocked by: 04

## Question

Which rows live in the DOM, and how does scrolling move the window?

Decide: the virtualization window (viewport rows plus how much overscan); whether scrolling is a native scroll container with a scrollbar and pixel offsets, or row-granular and keyboard-driven; how the total scroll height is known (spacer element?); how the window re-renders on scroll (replace children? reuse rows? how is the cursor's row kept highlighted?); whether the status/message row sits outside the scroll container; and whether the mouse wheel scrolls.

## Answer

**Native scroll owns the offset; the app reconciles it at scroll-end.** The grid body is a scroll container (`overflow-y: auto`). During a scroll its `scrollTop` is an arbitrary pixel offset; `topRow` is the integer Row index the app derives from it.

**The window.** `@tanstack/react-virtual` (over React + Vite + TanStack Redact): `count: totalRows`, fixed `estimateSize: () => cellH`, spacer at `getTotalSize()` so the scroll height is `totalRows * cellH`, overscan 4 Rows either side, items positioned by `translateY` from the virtualizer's `start`. `totalRows` is known from the wrap (sum of Rows per Line).

**Scroll-end.** On the container's `scrollend` event (with a ~120ms idle debounce as a fallback): `topRow = round(scrollTop / cellH)`; if `scrollTop` drifted from `topRow * cellH`, write it back; move the Cursor to the Cell now under its screen position — same screen Row, same desired column, clamped to that Row's length — and that screen column becomes the new desired column. Mid-scroll the Cursor stays where it logically is (off-screen if it is); a key pressed mid-scroll settles first, then the motion applies.

**Key motions.** Zero scroll margin: after any motion, `scrollToIndex(cursorRow, { align: 'auto' })` scrolls the minimum needed to keep the Cursor's Row visible, so `j` at the bottom Row scrolls by one Row and Ctrl-D/Ctrl-U land the Cursor `floor(rows/2)` Rows further.

**Render shape.** One grid component owns the state (Document, Cursor, desired column, geometry) and maps `virtualItems` to memoised `Row` components taking `cursorCol`; a cursor move re-renders the two affected Rows only. Cells are plain spans written from the `Char`s — no direct DOM writes, no mutable store.

**Status Row.** A fixed sibling below the scroll container: the scroll box is exactly `rows * cellH`, the status Row sits beneath it, is not virtualized, never scrolls, and the scrollbar stops at it.

**Mouse wheel / trackpad.** Works natively — the container scrolls — and settles through the same scroll-end rule.
