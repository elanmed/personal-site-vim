# Statusline and messages

Type: grilling
Status: resolved
Blocked by: 05

## Question

What does the bottom status/message row show, and when does it change?

Decide: its contents and layout (route/path, position — logical line:col or screen row:col? — and the `NORMAL` mode label); its styling group; transient messages and their rules (which events produce one: `gf` on a non-link cell, navigation failure, unknown key? vim-style `E…` strings or plain words?); and when a message clears (next key? timeout?). There are no counts (see ticket 05), so nothing is echoed for a pending count.

## Answer

**Contents and layout.** The row reads `<route>  <line>:<col>  NORMAL`: the document's route (e.g. `/about`), the Cursor's logical line:col (1-based, vim-style), and `NORMAL`. The markdown source file path is not shown.

**Messages.** Only failures produce one, in plain lowercase words (no `E…` codes): `gf` on a cell with no link (`no link under cursor`), a navigation target that does not resolve (`unknown route: /x`), and an unmatched key (`unknown key: 5`). Successful actions show nothing.

**Display and clearing.** A message replaces the whole row's text; the next keypress clears it and is then processed normally (never swallowed); no timeout.

**Styling.** The whole row, messages included, is the `StatusLine` Highlight group (`base05` on `base01`); no separate message or error group.
