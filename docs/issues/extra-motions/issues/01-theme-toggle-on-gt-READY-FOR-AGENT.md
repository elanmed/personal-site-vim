# 01: Theme toggle on gt

**What to build:** pressing `gt` toggles between the light and dark themes and persists the choice, while `t` no longer touches the theme and stays free for till-char. The help dialog's App group shows the toggle as `gt` with the same description, replacing the `t` row; the toggle still causes no grid re-render, a repeated `gt` toggles only once, and with the help dialog open (or on a coarse pointer) `gt` is inert.

**Blocked by:** None (can start immediately)

- [ ] `gt` toggles the theme and writes `localStorage.theme`
- [ ] `t` alone leaves the theme alone
- [ ] A count before `gt` is dropped and the toggle still runs
- [ ] `gt` is inert while the help dialog is open and on a coarse pointer
- [ ] The help dialog's App group lists `gt` with "toggle the light and dark theme", and no `t` row remains
