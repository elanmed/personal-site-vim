# 05: Scroll and row virtualization

Status: ready-for-agent
Blocked by: 03

## What to build

A grid that scrolls and windows: the native scroll container owns the pixel offset, `@tanstack/react-virtual` renders a fixed-height Row window over a `totalRows * cellH` spacer, and memoised Rows keep re-renders to the rows that changed.

## Acceptance criteria

- [ ] only the visible rows plus an overscan of 4 are in the DOM, at a fixed height of `cellH`, positioned from the virtualizer's start over a `totalRows * cellH` spacer (§11.2)
- [ ] the wheel and trackpad scroll natively through the container (§11.2)
- [ ] the status row stays a fixed sibling beneath the scroll box, which is exactly `rows * cellH` high (§11.2)
- [ ] `totalRows` comes from the wrap, so a long document scrolls to its last Row (§10.2, §11.2)
- [ ] a Playwright spec wheels through a long document and asserts the windowed row set (§19.2)
