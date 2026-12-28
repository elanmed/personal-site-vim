# 02: Extract useGridKeyboard

Blocked by: none

## What to build

The window `keydown` listener leaves `Grid` for its own hook. The hook owns the guard that decides whether the grid listens at all (fine pointer, a **MdCursor**, at least one **ScreenRow**), the listener, and the dispatch it produces with the **Grid** context at the time of the press — including the case where a press is one the browser shares with the grid and must have its default prevented.

The decision the listener makes from a **Grid state**, a **KeyPress** and a context becomes a pure exported function returning whether the default is prevented and which press action to dispatch (or none).

## Acceptance criteria

- [ ] the `keydown` listener and its guard live in the hook, and `Grid` no longer names the event or the listener
- [ ] a pure exported function decides, from the state, the press and the context, whether the default is prevented and which action is dispatched
- [ ] the existing select-press-handled behaviour is reused, not reimplemented
- [ ] the dependency array and the guard are carried over unchanged, so the listener attaches and detaches at the same moments as before
- [ ] node tests cover: a press that dispatches an action, a press the browser shares whose default is prevented, and a press that produces no action
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid and help specs pass
