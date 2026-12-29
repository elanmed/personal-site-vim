# 03: Extract useGridScroll

Blocked by: none

## What to build

Both scroll effects move out of `Grid` into one hook, together with the `topRow` value they publish and the callback that computes it: the `scroll`/`scrollend` listeners that publish the top **ScreenRow** and settle the **Grid state** after an idle delay, and the effect that publishes and settles whenever the context or the help dialog changes.

The settle logic becomes a pure exported function with the timer functions injected: a scroll publishes immediately and arms the idle timer, the timer firing or `scrollend` publishes and settles, a new scroll replaces the pending timer, and cleanup clears it. An open help dialog suppresses the listeners and the settle.

## Acceptance criteria

- [ ] the hook owns the scroll listeners, the top-row value it publishes, the callback computing that value, and returns the top row `Grid` renders
- [ ] the publish-and-settle-on-change behaviour is inside the same hook, not left in `Grid`
- [ ] the settle logic is a pure exported function taking its timer functions as injected options — no `window` timer read inside it
- [ ] a scroll publishes at once and arms the idle timer; the timer firing or `scrollend` publishes and settles; a further scroll replaces the pending timer; teardown clears it
- [ ] an open help dialog leaves the listeners off and suppresses the settle, as before
- [ ] the idle delay is a named constant, moved with the code it belongs to
- [ ] node tests cover the four timer cases and the help-open suppression, using injected fakes rather than real timers
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid and help specs pass
