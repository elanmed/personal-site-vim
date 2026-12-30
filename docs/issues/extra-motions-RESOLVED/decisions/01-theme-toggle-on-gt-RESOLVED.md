# Theme toggle on gt

Type: grilling

## Question

`KEYMAP` binds `t` to `toggle-theme`, but `t{char}` needs `t` for till-char. Where does the theme toggle go?

## Answer

`gt`.

Decision 08 recorded `<Space>t` (leader-pending), but the client shipped plain `t`; the toggle moves to `gt`, joining `gg` and `gf` under the `g` prefix the keymap already resolves as a pending sequence. A stray count in front of it is dropped and the toggle runs (`3gt` toggles, per the stray-count rule of decision 22), and it stays an **App** group entry. `t` is free for till-char.

**Deliberately not done.** No ADR: one keymap entry, trivially reversed.

