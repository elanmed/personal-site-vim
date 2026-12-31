# Spec: Visitor

The domain vocabulary (**Document**, **MdRow**, **MdCursor**, **Viewport**, **Notice**, **Glide**, **Route**, **Visitor**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

What the site knows about the person in front of it — whether they are a key-driven visitor on a fine pointer, and the four facts it remembers about them — is decided in seven modules and declared five times.

The pointer rule is re-asked wherever it matters: `shouldShowNotice` (`notice.ts`), `mdCursorForPointer` (`use-grid-cursor-mode.ts`), `viewportTopForPointer` (`use-grid-scroll-restore.ts`), the early return in `useGridKeyboard`, and `shouldGlide` (`glide.ts`) each take a `coarsePointer` or a `matchMedia` and decide again what a coarse pointer gets, and `Grid` threads the boolean into five call sites. Read one module in isolation and it looks right; only the count shows that "what a coarse-pointer visitor gets" is a policy with no owner.

The persistence side is the same shape: `CursorModeStorage`, `RestoreStorage`, `EffectsStorage`, `NoticeStorage` and `toggleTheme`'s inline `{ setItem }` are five structural copies of one two-method type; `window.localStorage` is passed in from `Grid` four separate times; and the four keys the client owns (`cursor`, `top`, `theme`, `noticeSeen`) are owned by three different modules, each with its own parse, validate and fallback.

The cost is that a fifth remembered fact needs a sixth structural storage type and another pass-through parameter, that a node test for any one consumer has to build its own storage and its own pointer flag, and that an unreadable value's fallback is four independent decisions rather than one module's contract.

## Solution

One module models the **Visitor**: created once from the browser's storage and `matchMedia`, it answers whether this visitor is key-driven and recalls or remembers the four facts, each under its own key and shape — the **MdCursor**, the **Viewport**'s top **ScreenRow** per **Route**, the theme, and whether the **Notice** has been dismissed. The coarse-pointer policy lives there for the two facts that are the grid's: a visitor who is not key-driven has no restored **MdCursor** and no restored top, and no consumer re-checks that.

Consumers ask the **Visitor** instead of carrying `storage`, `route` and `coarsePointer` in their own options. Nothing a visitor sees changes: the same four keys, the same stored shapes, the same fallbacks.

## User Stories

1. As a developer, I want one module that names the storage keys the client owns and the shape each holds, so that a new remembered fact has an obvious home.
2. As a developer, I want the parse, validate and fallback for each fact written once, so that an unreadable or stale value falls back in one place rather than four.
3. As a developer, I want the **Viewport**'s top **ScreenRow** recalled only for the **Route** it was stored for, as it is today.
4. As a developer, I want a coalesced pointer to get no restored **MdCursor** and no restored top without any consumer re-checking, so that the policy is one decision rather than five guards.
5. As a developer, I want one predicate for "this is a key-driven visitor", so that the **Notice** and the **Glide** read it instead of importing a media-query check or accepting a boolean.
6. As a developer, I want the theme toggle to read and write the theme through the **Visitor**, so that the theme key has one owner.
7. As a developer, I want a pointer-mode change to be a snapshot change, so that the **MdCursor**'s presence still follows the pointer mode as it does today.
8. As a developer, I want one storage interface instead of five structural copies, so that a fake storage is built once in the test helpers.
9. As a developer, I want `pointer.ts` to keep the media-query knowledge but stop being imported by feature modules, so that the one reader of `(pointer: coarse)` is the **Visitor**.
10. As a visitor, I want my **MdCursor**, my scroll position on this **Route**, my theme and the **Notice**'s dismissal to persist exactly as they do today.
11. As a reviewer, I want the coarse-pointer policy written in the spec and in the module, so that it is not implied by five one-line guards.
12. As a developer, I want the node tests that pinned the old per-module predicates to move to the **Visitor**, so that the policy is asserted in one suite.

## Implementation Decisions

1. **One module: `src/client/visitor.ts`.** Created once with `{ storage, matchMedia }`. It exposes a store-shaped snapshot (`subscribe`, `getSnapshot`) whose value carries `keyDriven`, and the four memories: `recallCursor({ mdRows })` / `rememberCursor({ mdCursor })`, `recallTop({ route })` / `rememberTop({ route, top })`, `recallTheme()` / `rememberTheme({ theme })`, `hasSeenNotice()` / `markNoticeSeen()`.
2. **The same four keys and shapes.** `cursor` against `mdCursorSchema`, `top` against `viewportTopSchema` with the **Route** compared on recall, `theme`, `noticeSeen` — unchanged, so no visitor loses state on deploy and the e2e seeding keeps working.
3. **The pointer decision is the Visitor's.** It reads `(pointer: coarse)` through `pointer.ts`, subscribes to the media query's `change` event, and exposes `keyDriven`. `pointer.ts` stays as the media-query adapter and is imported by the **Visitor** alone.
4. **The coarse-pointer policy is two answers, not five guards.** `recallCursor` returns null and `recallTop` returns null for a non-key-driven visitor, which is the policy `mdCursorForPointer` and `viewportTopForPointer` hold today; everything else a coarse pointer does not get (**Notice**, **Glide**, the key listener) reads `keyDriven`.
5. **The homepage rule stays with the Notice.** `shouldShowNotice` keeps "not on `/`", asking the **Visitor** for the pointer and the dismissal.
6. **The theme keeps its DOM side.** `toggleTheme` keeps writing the `data-theme` attribute; it takes the **Visitor**'s theme memory instead of a storage.
7. **`cursor-storage.ts` goes.** Its four functions become the **Visitor**'s two pairs, and its test file's cases move to `visitor.test.ts`.
8. **No behavioural change.** Same fallbacks: `MD_ORIGIN` for a missing, unreadable or invalid cursor; `null` for a missing, unreadable, invalid or other-**Route** top; the theme attribute's current value for a missing theme; "not seen" for a missing notice key.

## Testing Decisions

- A good test drives the **Visitor**'s interface with a fake storage and a fake media query, and asserts whole results with `deepEqual` — the stored string, the recalled value, the `keyDriven` snapshot.
- The seam is the **Visitor**'s interface. The storage cases move over from `cursor-storage.test.ts`; the coarse-pointer policy cases move from the hook-level tests (`cursorModeAction`, `viewportTopForPointer`) into `visitor.test.ts`.
- The existing `notice.test.ts`, `glide.test.ts` and `theme.test.ts` suites stay and are updated to hand a **Visitor** in where they hand a storage or a `coarsePointer` flag in today.
- The Playwright specs stay as the acceptance test for persistence: restored scroll, restored **MdCursor**, theme toggle and the **Notice**'s dismissal.

## Out of Scope

- A new storage medium (cookies, IndexedDB) or a cross-tab sync story.
- Changing any stored key or stored shape.
- The **Grid runtime**'s seam: this spec changes what is asked for, not who wires the DOM.
- Any change to the **Notice**'s copy, duration or dismissal events.
- A general settings surface or a preferences UI.

## Further Notes

- **Visitor** joins `GLOSSARY.md` with this spec: the client's model of the person in front of it, and what the site remembers about them.
- The [grid-runtime effort](../grid-runtime/spec.md) consumes the **Visitor** as a collaborator; its tickets 02 and 03 assume this effort's ticket 02 has landed.
- Size: three tickets, each leaving the suite green. Deleted modules: `cursor-storage.ts`.
