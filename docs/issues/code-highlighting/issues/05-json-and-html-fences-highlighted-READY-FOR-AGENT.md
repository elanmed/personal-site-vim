# 05: json and html fences highlight

**What to build:** A fenced code block whose **Fence language** is `json` or `html` paints its tokens into the eight code groups on a `text` base, using the pipeline ticket 03 built.

**Blocked by:** 03

- [ ] `json` and `html` grammar dependencies are installed and their queries emit only the eight code groups
- [ ] A `json` fence and an `html` fence each assert their painted rows, tokens over a `text` base
- [ ] The full content build passes with every supported language's fences highlighted, and the page artifacts still validate against the page schema

