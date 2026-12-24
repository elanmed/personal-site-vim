# Statusline and messages

Type: grilling
Status: claimed
Blocked by: 05

## Question

What does the bottom status/message row show, and when does it change?

Decide: its contents and layout (route/path, position — logical line:col or screen row:col? — and the `NORMAL` mode label); its styling group; transient messages and their rules (which events produce one: `gf` on a non-link cell, navigation failure, unknown key? vim-style `E…` strings or plain words?); and when a message clears (next key? timeout?). There are no counts (see ticket 05), so nothing is echoed for a pending count.
