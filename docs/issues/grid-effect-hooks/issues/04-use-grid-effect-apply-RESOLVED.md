# 04: Extract useGridEffectApply

Blocked by: none

## What to build

The bridge that turns the **Grid state** listener's **Grid effects** into something the browser does leaves `Grid` for its own hook, taking with it the effect switch currently sitting at the top of the component file (currently untested) and the reduced-motion-aware scroll snap.

The effect switch becomes a pure exported function taking the list of effects and its collaborators as options — the scroll box, the row-offset scroller, the link browser, the theme toggler, storage and the reduced-motion flag — so each effect case is assertable with fakes. The scroll snap moves to the measurement module beside the scroll-offset function, with reduced motion arriving as an argument rather than read from a media query. The hook keeps the ref reassignment that lets the store listener reach the switch, and the guard that does nothing until the geometry and the scroll box exist.

## Acceptance criteria

- [ ] the effect switch is a pure exported function: every **Grid effect** in the union is handled, and an empty list does nothing
- [ ] its collaborators — scroll box, row-offset scroller, link browser, theme toggler, storage, reduced-motion flag — arrive as one options object; nothing inside reads a module global or `window`
- [ ] the scroll snap lives in the measurement module, takes the reduced-motion flag as an argument, jumps the scroll offset when motion is reduced and scrolls smoothly otherwise
- [ ] the hook keeps the guard that applies no effects until the geometry and scroll box exist
- [ ] the ref assignment's timing relative to render is unchanged, so the store listener still reaches the current switch
- [ ] node tests cover snap-scroll (both motion branches and the offset it lands on), scroll-to-row (row times cell height), link assign, external open, theme toggle, cursor persistence and help-seen, each asserting the fake's recorded effect
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid, help, homepage and theme specs pass
