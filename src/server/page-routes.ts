import { join } from "node:path";
import { acceptsMarkdown } from "#src/server/accept.ts";
import { negotiatedHeaders } from "#src/server/headers.ts";
import type { Matcher } from "#src/server/middleware.ts";
import { readPageArtifacts, routeFor } from "#src/server/page-artifacts.ts";
import { readShell, renderShell } from "#src/server/shell.ts";
import type { Page } from "#src/shared/types.ts";
import { toMdPath } from "#src/shared/utils.ts";

export function markdownUrlFor(relPath: string): string {
  return join("/", "markdown", toMdPath(relPath));
}

export function makePageMatcher(
  relPath: string,
  {
    page,
    shell,
    markdown,
    screenReaderDocument,
  }: {
    page: Page;
    shell: string;
    markdown: Buffer;
    screenReaderDocument: string;
  },
): Matcher {
  const html = renderShell(shell, {
    title: page.title,
    description: page.description,
    markdownUrl: markdownUrlFor(relPath),
    page,
    screenReaderDocument,
  });

  return {
    pattern: new URLPattern({ pathname: routeFor(relPath) }),
    handle: (ctx) => {
      if (acceptsMarkdown(ctx.req.headers.accept)) {
        ctx.res
          .writeHead(200, negotiatedHeaders("text/markdown; charset=utf-8"))
          .end(markdown);
        return;
      }

      ctx.res
        .writeHead(200, negotiatedHeaders("text/html; charset=utf-8"))
        .end(html);
    },
  };
}

export function buildPageRoutes(): Matcher[] {
  const shell = readShell();

  return readPageArtifacts().map(
    ({ relPath, page, markdown, screenReaderDocument }) =>
      makePageMatcher(relPath, {
        page,
        shell,
        markdown,
        screenReaderDocument,
      }),
  );
}
