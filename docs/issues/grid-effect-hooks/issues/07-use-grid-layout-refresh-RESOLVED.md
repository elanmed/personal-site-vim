# 07: Extract useGridLayoutRefresh

Blocked by: none

## What to build

The effect that keeps the layout store honest leaves `Grid` for its own hook: it observes the container's size, watches the device pixel ratio, and refreshes once the fonts are ready — then disconnects and unsubscribes on teardown.

The wiring becomes a pure exported function taking the refresh to call plus its sources as injected options: an element observer, the pixel-ratio watch and the font-ready promise. It returns the cleanup.

## Acceptance criteria

- [x] the effect lives in the hook, and `Grid` no longer names an observer, a pixel ratio or the font-ready promise
- [x] the observer, the pixel-ratio watch and the font-ready promise arrive as one options object, so the wiring is assertable without a DOM
- [x] each of the three sources reaches the refresh, the initial refresh happens once, and the returned cleanup disconnects the observer and stops the pixel-ratio watch
- [x] the hook reads no global directly: the container ref and the store arrive as options
- [x] the dependency array is carried over unchanged
- [x] node tests assert that each source triggers a refresh, that teardown releases both subscriptions, and that a missing container wires nothing
- [x] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid specs pass
