# 05: Blog list check

Blocked by: 04

## What to build

A content-build check that the list on `content/blog/index.md` and the posts beside it agree.

## Acceptance criteria

- [ ] every `content/blog/*.md` other than `index.md` is linked from the list page; a missing link fails the build naming the post
- [ ] every post link on the list page resolves to a post (the existing unresolved-link check covers the same-target case)
- [ ] node tests cover a complete list and a post with no entry
- [ ] `node --test`, `npm run lint`, `npm run types` pass
