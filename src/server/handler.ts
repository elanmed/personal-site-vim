import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { noCacheHeaders } from "#src/server/headers.ts";
import {
  serveFile,
  serveStatic,
  type Context,
  type Handler,
  type Matcher,
} from "#src/server/middleware.ts";
import { makeNotFoundHandler } from "#src/server/not-found.ts";
import { buildPageRoutes } from "#src/server/page-routes.ts";
import {
  ASSETS_DIR,
  BLOG_DIR,
  DIST_DIR,
  FONTS_DIR,
  MARKDOWN_DIR,
} from "#src/server/paths.ts";
import { resolveRequestPath } from "#src/server/request-path.ts";
import { readShell } from "#src/server/shell.ts";
import { isNullish } from "#src/shared/utils.ts";

const ASSET_HEADERS = {
  "cache-control": "public, max-age=31536000, immutable",
};

export function createRequestHandler() {
  const routes = buildRoutes();
  const notFound = makeNotFoundHandler(readShell());

  return async (
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    const url = request.url;

    if (isNullish(url)) {
      response.writeHead(500).end();
      return;
    }

    const resolved = resolveRequestPath(url);
    if (resolved.kind === "invalid") {
      notFound({ req: request, res: response, file: "" });
      return;
    }

    if (resolved.kind === "redirect") {
      response.writeHead(308, { location: resolved.location }).end();
      return;
    }

    for (const { pattern, handle, filePrefix } of routes) {
      if (pattern.exec({ pathname: resolved.pathname }) === null) continue;

      const ctx: Context = {
        req: request,
        res: response,
        file:
          filePrefix === undefined
            ? ""
            : resolved.pathname.slice(filePrefix.length),
      };

      await handle(ctx);

      if (!response.writableEnded) notFound(ctx);

      return;
    }

    notFound({ req: request, res: response, file: "" });
  };
}

function buildRoutes(): Matcher[] {
  return [
    fileRoute("/assets/", serveStatic(ASSETS_DIR, { headers: ASSET_HEADERS })),
    fileRoute("/fonts/", serveStatic(FONTS_DIR)),
    fileRoute(
      "/markdown/",
      serveStatic(MARKDOWN_DIR, {
        headers: noCacheHeaders("text/plain; charset=utf-8"),
      }),
    ),
    {
      pattern: new URLPattern({ pathname: "/favicon.svg" }),
      handle: serveFile(join(DIST_DIR, "favicon.svg")),
    },
    {
      pattern: new URLPattern({ pathname: "/resume.pdf" }),
      handle: serveFile(join(DIST_DIR, "resume.pdf")),
    },
    ...buildPageRoutes(),
    // After the page routes: the `/blog/<slug>` pages share the `/blog/` prefix.
    fileRoute("/blog/", serveStatic(BLOG_DIR)),
  ];
}

function fileRoute(prefix: string, handle: Handler): Matcher {
  return {
    pattern: new URLPattern({ pathname: `${prefix}*` }),
    handle,
    filePrefix: prefix,
  };
}
