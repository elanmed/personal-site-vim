import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, relative, resolve } from "node:path";
import { fsDeps } from "#src/server/deps.ts";
import { isNullish, tryCatchAsync } from "#src/shared/utils.ts";

const contentTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
};

const ALWAYS_ALLOWED = ["HEAD", "OPTIONS"];

export interface Context {
  req: IncomingMessage;
  res: ServerResponse;
  file: string;
  filePath?: string;
}

export type Next = () => Promise<void>;

export type Handler = (ctx: Context) => Promise<void> | void;

export type Middleware = (ctx: Context, next: Next) => Promise<void> | void;

export interface Matcher {
  pattern: URLPattern;
  handle: Handler;
  filePrefix?: string;
}

interface FileOptions {
  headers?: Record<string, string>;
}

export function runMiddleware(middleware: Middleware[]) {
  return async (ctx: Context): Promise<void> => {
    let index = 0;

    const next = async (): Promise<void> => {
      const fn = middleware[index++];

      if (isNullish(fn)) return;

      await fn(ctx, next);
    };

    await next();
  };
}

export function withSupportedMethods(supportedMethods: string[]): Middleware {
  return (ctx, next) => {
    const method = ctx.req.method;

    if (isNullish(method)) {
      ctx.res.writeHead(405).end();
      return;
    }

    if (ALWAYS_ALLOWED.includes(method)) {
      return next();
    }

    if (!supportedMethods.includes(method)) {
      ctx.res.writeHead(405).end();
      return;
    }

    return next();
  };
}

export function restrictedToDir(dir: string): Middleware {
  return (ctx, next) => {
    const resolved = resolve(dir, ctx.file);
    const inside = relative(dir, resolved);

    if (inside === "" || inside.startsWith("..")) {
      ctx.res.writeHead(404).end();
      return;
    }

    ctx.filePath = resolved;
    return next();
  };
}

export function serveStatic(
  dir: string,
  { headers = {} }: FileOptions = {},
): Handler {
  return runMiddleware([
    withSupportedMethods(["GET"]),
    restrictedToDir(dir),
    sendFile({ headers }),
  ]);
}

export function serveFile(
  path: string,
  { headers = {} }: FileOptions = {},
): Handler {
  return runMiddleware([
    withSupportedMethods(["GET"]),
    (ctx, next) => {
      ctx.filePath = path;
      return next();
    },
    sendFile({ headers }),
  ]);
}

export function sendFile({ headers = {} }: FileOptions = {}): Middleware {
  return async (ctx, next) => {
    if (isNullish(ctx.filePath)) {
      ctx.res.writeHead(500).end();
      return;
    }

    const type =
      contentTypes[extname(ctx.filePath)] ?? "application/octet-stream";

    const result = await tryCatchAsync(fsDeps.readFile(ctx.filePath));

    if (!result.ok) {
      const code = (result.error as NodeJS.ErrnoException).code;

      if (code === "ENOENT") return next();

      ctx.res.writeHead(500).end();
      return;
    }

    ctx.res
      .writeHead(200, { "content-type": type, ...headers })
      .end(result.value);
  };
}
