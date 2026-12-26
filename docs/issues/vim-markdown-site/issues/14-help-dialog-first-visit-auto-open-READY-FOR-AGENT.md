# 13: Help dialog first-visit auto-open

Blocked by: 13

## What to build

The dialog opening automatically on a first visit, with a `localStorage` flag written on the first close so a reload mid-read shows it again and it never auto-opens twice.

## Acceptance criteria

- [ ] the dialog opens automatically on the first visit (§16.1)
- [ ] the `localStorage` flag is written on first close, so a reload mid-read shows it again and it never auto-opens twice (§16.1)
- [ ] a Playwright spec covers first-visit auto-open (§19.2)
