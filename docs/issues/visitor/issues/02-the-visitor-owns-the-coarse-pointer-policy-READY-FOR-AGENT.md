# 02: the Visitor owns the coarse-pointer policy

**What to build:** the **Visitor** reads `(pointer: coarse)` through `pointer.ts`, exposes `keyDriven` in its snapshot, and bakes the policy into the two answers that are the grid's: `recallCursor` returns null (no restored **MdCursor**) and `recallTop` returns null for a visitor who is not key-driven. `mdCursorForPointer` and `viewportTopForPointer` are deleted.

**Blocked by:** 01

- [ ] The **Visitor**'s snapshot carries `keyDriven` and follows a pointer-mode change through the media query's `change` event
- [ ] `recallCursor` returns null for a non-key-driven visitor and the clamped stored **MdCursor** for a key-driven one
- [ ] `recallTop` returns null for a non-key-driven visitor and the stored position for a key-driven one
- [ ] `pointer.ts` is imported by the **Visitor** alone; the grid modules take the visitor, not a `coarsePointer` flag
- [ ] `mdCursorForPointer` and `viewportTopForPointer` are deleted and their policy cases are asserted in `visitor.test.ts`
- [ ] The Playwright specs pass unchanged

## Comments
