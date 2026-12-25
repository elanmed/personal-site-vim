# 09: Light palette and the theme toggle

Status: resolved
Blocked by: 04

## What to build

The second base16 palette, the pre-paint theme script, and the `<Space>t` toggle with its leader-pending state and `localStorage` persistence.

## Acceptance criteria

- [x] both palettes are CSS-variable blocks keyed by group name, sharing the slot map, selected by `data-theme` on the root (§15.1–15.2)
- [x] first visit follows `prefers-color-scheme`, otherwise dark; an explicit choice in `localStorage.theme` wins on later visits (§15.4)
- [x] `data-theme` is set before first paint, so no wrong-palette flash (§9, §15.4)
- [x] `<Space>t` toggles, writes `localStorage.theme` and triggers no React re-render; any other second key cancels both and is consumed, not re-dispatched (§15.3)
- [x] a Playwright spec toggles the theme and asserts the root attribute and persistence across reloads (§19.2)

## Comments

- `Grid` registers `t` through `useHotkey` from `@tanstack/react-hotkeys` (aliased onto Redact by the `@tanstack/redact/vite` plugin, so no React package is installed), replacing the spec's original `<Space>t` leader with a plain `t` chord (`requireReset: true`).
- The toggle flips `data-theme` and writes `localStorage.theme` directly, with no React state, and the pre-paint inline head script ignores stored values outside `dark`/`light`.
