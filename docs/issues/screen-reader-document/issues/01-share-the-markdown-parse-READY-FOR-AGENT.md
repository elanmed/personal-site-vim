# 01: Share the markdown parse

**What to build:** One server-side entry point that parses a markdown body into the tree-sitter block tree and the **Document**'s inline trees, so both the **Document** and the coming **Screen-reader document** read the same trees instead of parsing twice. No new behaviour: the **Document**'s cells, highlight groups and **Link target**s are exactly as they are today.

**Blocked by:** None (can start immediately)

- [ ] A single exported parse returns the block tree, the parsed inlines and the source, and the **Document** parse is built on it
- [ ] A second consumer can walk the blocks and inlines with the link context's **Link target** resolution available to it
- [ ] The existing parse suite passes unchanged; no new test asserts the new shape beyond what its first real consumer needs
