import { extname, join, relative } from "node:path";
import { acceptsMarkdown } from "#src/server/accept.ts";
import { fsDeps } from "#src/server/deps.ts";
import { negotiatedHeaders } from "#src/server/headers.ts";
import type { Matcher } from "#src/server/middleware.ts";
import { MARKDOWN_DIR, PAGES_DIR } from "#src/server/paths.ts";
import { readShell, renderShell } from "#src/server/shell.ts";
import { describeIssues, pageSchema } from "#src/shared/schema.ts";
import type { Page } from "#src/shared/types.ts";
import { stripPathExtension, toMdPath } from "#src/shared/utils.ts";

export function routeFor(relPath: string): string {
  const withoutExt = stripPathExtension(relPath);

  if (withoutExt === "index") return join("/", "");
  if (withoutExt.endsWith("/index")) {
    return join("/", withoutExt.slice(0, withoutExt.lastIndexOf("/index")));
  }

  return join("/", withoutExt);
}

export function markdownUrlFor(relPath: string): string {
  return join("/", "markdown", toMdPath(relPath));
}

export function makePageMatcher(
  relPath: string,
  { page, shell, markdown }: { page: Page; shell: string; markdown: Buffer },
): Matcher {
  const html = renderShell(shell, {
    title: page.title,
    description: page.description,
    markdownUrl: markdownUrlFor(relPath),
    page,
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

  const sources = new Map<string, string>();
  const matchers: Matcher[] = [];

  for (const entry of fsDeps.readdirSync(PAGES_DIR, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (entry.isDirectory()) continue;

    if (extname(entry.name) !== ".json") {
      throw new Error(
        `dist/pages/: only .json files are allowed, found ${entry.name}`,
      );
    }

    const absPath = join(entry.parentPath, entry.name);
    const relPath = relative(PAGES_DIR, absPath);
    const route = routeFor(relPath);

    const existing = sources.get(route);
    if (existing !== undefined) {
      throw new Error(`duplicate route ${route}: ${existing} and ${relPath}`);
    }
    sources.set(route, relPath);

    const page = readPage(relPath, fsDeps.readFileSync(absPath).toString());
    const markdown = fsDeps.readFileSync(join(MARKDOWN_DIR, toMdPath(relPath)));

    matchers.push(makePageMatcher(relPath, { page, shell, markdown }));
  }

  return matchers;
}

function readPage(relPath: string, raw: string): Page {
  const result = pageSchema.safeParse(JSON.parse(raw) as unknown);

  if (!result.success) {
    throw new Error(
      `dist/pages/${relPath}: invalid page: ${describeIssues(result.error)}`,
    );
  }

  return result.data;
}
