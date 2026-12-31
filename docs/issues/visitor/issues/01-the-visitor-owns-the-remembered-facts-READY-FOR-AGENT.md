# 01: the Visitor owns the four remembered facts

**What to build:** `src/client/visitor.ts`, created once from `{ storage, matchMedia }`, that recalls and remembers the four facts the client persists — the **MdCursor**, the **Viewport**'s top **ScreenRow** per **Route**, the theme, and whether the **Notice** has been dismissed — with the same keys, shapes and fallbacks as today. `cursor-storage.ts` is deleted and its callers read through the **Visitor**.

**Blocked by:** None (can start immediately)

- [ ] The **Visitor** exposes `recallCursor`, `rememberCursor`, `recallTop`, `rememberTop`, `recallTheme`, `rememberTheme`, `hasSeenNotice`, `markNoticeSeen`
- [ ] The four keys are `cursor`, `top`, `theme` and `noticeSeen`, with today's stored shapes and the same fallbacks for a missing, unreadable or invalid value
- [ ] A top stored for another **Route** recalls as null
- [ ] `cursor-storage.ts` is deleted and its test cases move into `visitor.test.ts`
- [ ] `use-grid-cursor-mode.ts`, `use-grid-scroll-restore.ts` and `use-grid-effect-apply.ts` read through the **Visitor** instead of `cursor-storage.ts`
- [ ] One storage interface replaces the four structural ones (`CursorModeStorage`, `RestoreStorage`, `EffectsStorage`, `NoticeStorage`)
- [ ] The Playwright specs pass unchanged: cursor restore, scroll restore, theme toggle and **Notice** dismissal

## Comments
