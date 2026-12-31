# Collection membership lives in the blog list

A **Collection** is recorded nowhere but `content/blog/index.md`: a plain label paragraph, then the collection's posts as ordinary list items beneath it, the `order`-0 post first. The previous site carried `collection: { name, order }` in each post's frontmatter, and the content migration deliberately dropped it; the list page is already hand-authored markdown and already the link registry `assertBlogListLinksEveryPost` checks, so a frontmatter field would add a second record of the same fact needing its own check against the first, and nothing yet consumes membership outside the list.

## Considered Options

- **Restore `collection` frontmatter on the posts, with a build check that the list nests them to match.** Rejected: two records of one fact, and a new check to keep them agreeing, for a concept only the list page renders.
- **Frontmatter as the source of truth, the build generating the list page.** Rejected: the list page is authored markdown like every other **Document**; generating it would make `/blog` the one route with no source file to edit.
- **Nesting the members under the collection's order-0 post as an indented sub-list.** Rejected: it makes the order-0 post's bullet the collection's identity, which reads as a parent/child relation the posts do not have.

## Revisit when

- Anything outside the list page reads collection membership — a collection route, prev/next links between siblings, a post body naming its collection.
