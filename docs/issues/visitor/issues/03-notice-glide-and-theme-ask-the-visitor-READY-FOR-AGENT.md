# 03: the Notice, the Glide and the theme ask the Visitor

**What to build:** `shouldShowNotice`, `shouldGlide` and `toggleTheme` take the **Visitor** instead of a storage or a `coarsePointer` flag: the **Notice** asks whether the visitor is key-driven and has not dismissed it, the **Glide** asks the same question, and the theme toggle reads and writes through the **Visitor**'s theme memory. `use-notice.ts` and `Grid.tsx` pass the visitor down instead of `storage` and `coarsePointer`.

**Blocked by:** 01, 02

- [ ] `shouldShowNotice` takes the visitor and the **Route**: no **Notice** on `/`, none for a non-key-driven visitor, none once dismissed
- [ ] `shouldGlide` takes the visitor and the reduced-motion flag: no **Glide** for a non-key-driven visitor or a reduced-motion visitor
- [ ] `toggleTheme` takes the theme root and the **Visitor**'s theme memory, writing `data-theme` and the theme key exactly as today
- [ ] `use-notice.ts` takes the visitor, and `Grid.tsx` creates one **Visitor** and passes it down rather than `storage` and `coarsePointer`
- [ ] `notice.ts` and `glide.ts` import neither `pointer.ts` nor a storage type
- [ ] `notice.test.ts`, `glide.test.ts` and `theme.test.ts` are updated to hand a **Visitor** in; the Playwright specs pass unchanged

## Comments
