# 01: Extract useGridContext

Blocked by: none

## What to build

The shared `contextAt` callback — the thing the keyboard, scroll and reflow paths reach for to snapshot the **Grid** context at the current scroll position — moves out of `Grid` into its own hook file, beside the pure function it wraps.

The pure function takes the geometry, the **Document**'s rows, the **ScreenRows** and a scroll top, and returns the context or nothing when there is no geometry yet. The hook takes those inputs as one options object and returns the callback.

## Acceptance criteria

- [ ] the context a **Grid** context is built from is a pure exported function: no geometry yields nothing, geometry yields the context
- [ ] the hook takes one options object and returns the scroll-top-taking callback `Grid` already passes around
- [ ] `Grid` calls the hook and hands the same callback to the effects that need it; no other extraction is bundled in
- [ ] the context's dependency array is unchanged, so the callback changes identity exactly when it did before
- [ ] node tests cover the no-geometry case and the populated case, asserting the whole object with `deepEqual` and literal expected values
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid and help specs pass
