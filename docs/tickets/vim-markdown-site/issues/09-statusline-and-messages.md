# Statusline and messages

Type: grilling
Status: open
Blocked by: 05

## Question

What do the two bottom rows show, and when do they change?

The grid now keeps two fixed rows below the scroll box: the status/message row and a hint/tutorial row. Decide: each row's contents and layout (route/path, position — logical line:col or screen row:col? — and the `NORMAL` mode label); its styling group; transient messages and their rules (which events produce one: `gf` on a non-link cell, navigation failure, unknown key? vim-style `E…` strings or plain words?); and when a message clears (next key? timeout?). There are no counts (see ticket 05), so nothing is echoed for a pending count.
