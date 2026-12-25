import { extname, join, relative } from "node:path";
import { fsDeps } from "#src/deps.ts";
import type { Matcher } from "#src/middleware.ts";
import { DIST_DIR, PAGES_DIR } from "#src/paths.ts";
import { renderShell } from "#src/shell.ts";
import { describeIssues, pageSchema } from "#src/schema.ts";
import type { Page } from "#src/types.ts";
import { stripPathExtension, toMdPath } from "#src/utils.ts";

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
  { page, shell }: { page: Page; shell: string },
): Matcher {
  return {
    pattern: new URLPattern({ pathname: routeFor(relPath) }),
    handle: (ctx) => {
      const html = renderShell(shell, {
        title: page.title,
        description: page.description,
        markdownUrl: markdownUrlFor(relPath),
        page,
      });

      ctx.res
        .writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-cache",
          vary: "Accept",
        })
        .end(html);

      return Promise.resolve();
    },
  };
}

export function buildPageRoutes(): Matcher[] {
  const shell = fsDeps.readFileSync(join(DIST_DIR, "index.html")).toString();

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

    matchers.push(makePageMatcher(relPath, { page, shell }));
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
