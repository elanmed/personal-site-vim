# 13: Help dialog first-visit auto-open

Blocked by: 13

## What to build

The dialog opening automatically on a first visit, with a `localStorage` flag written on the first close so a reload mid-read shows it again and it never auto-opens twice.

## Acceptance criteria

- [x] the dialog opens automatically on the first visit (§16.1)
- [x] the `localStorage` flag is written on first close, so a reload mid-read shows it again and it never auto-opens twice (§16.1)
- [x] a Playwright spec covers first-visit auto-open (§19.2)

## Comments

Mid-implementation the user added: on mobile the dialog must not open on first open. §16.1 now reads "except on a `pointer: coarse` device (§12.4), where it never opens on its own", implemented by `shouldAutoOpenHelp` in `src/client/help.ts` and pinned by a `hasTouch: true` Playwright context.
