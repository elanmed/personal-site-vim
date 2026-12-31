# Collection membership lives in the blog list

A **Collection** is recorded nowhere but `content/blog/index.md`: a label list item, then the collection's posts as an indented sub-list beneath it, the `order`-0 post first. The previous site carried `collection: { name, order }` in each post's frontmatter, and the content migration deliberately dropped it; the list page is already hand-authored markdown and already the link registry `assertBlogListLinksEveryPost` checks, so a frontmatter field would add a second record of the same fact needing its own check against the first, and nothing yet consumes membership outside the list.

## Considered Options

- **Restore `collection` frontmatter on the posts, with a build check that the list nests them to match.** Rejected: two records of one fact, and a new check to keep them agreeing, for a concept only the list page renders.
- **Frontmatter as the source of truth, the build generating the list page.** Rejected: the list page is authored markdown like every other **Document**; generating it would make `/blog` the one route with no source file to edit.
- **Making the order-0 post itself the parent, with no separate label.** Rejected: it makes one post's bullet stand for the collection, which reads as a parent/child relation among the posts that they do not have.

## Revisit when

- Anything outside the list page reads collection membership — a collection route, prev/next links between siblings, a post body naming its collection.

