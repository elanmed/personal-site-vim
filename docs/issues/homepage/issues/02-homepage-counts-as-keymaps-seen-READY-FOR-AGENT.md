# 02: `/` counts as the keymaps being seen

Blocked by: none

## What to build

The homepage shows the keymaps inline, so `/` never auto-opens the help dialog and records `localStorage.helpSeen` on load, so a later visit to another route doesn't auto-open the dialog either (see [../spec.md](../spec.md)).

## Acceptance criteria

- [ ] `shouldAutoOpenHelp` in `src/client/help.ts` returns false on the `/` route
- [ ] loading `/` writes `localStorage.helpSeen = "true"` — on any pointer, coarse included (§12.4)
- [ ] `?` still opens the dialog on `/`, and the dialog's content is unchanged
- [ ] landing directly on another route with no `helpSeen` flag still auto-opens the dialog once, writing the flag on close (§16.1)
- [ ] node tests cover `shouldAutoOpenHelp` on `/` with and without the flag, and on another route with and without the flag
- [ ] a Playwright spec covers a fresh visit to `/`: no dialog, `helpSeen` written, and a reload or a navigation to another route still shows no dialog
- [ ] `docs/issues/vim-markdown-site/spec.md` §16.1 names `/` as the other way the keymaps count as seen
- [ ] `node --test`, `npm run lint`, `npm run types`, `npm run test:e2e` pass
