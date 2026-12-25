import { acceptsMarkdown } from "#src/accept.ts";
import { negotiatedHeaders } from "#src/headers.ts";
import type { Context } from "#src/middleware.ts";
import { renderNotFoundShell } from "#src/shell.ts";

const HTML_HEADERS = negotiatedHeaders("text/html; charset=utf-8");
const MARKDOWN_HEADERS = negotiatedHeaders("text/plain; charset=utf-8");

export function makeNotFoundHandler(shell: string): (ctx: Context) => void {
  const html = renderNotFoundShell(shell);

  return ({ req, res }) => {
    if (acceptsMarkdown(req.headers.accept)) {
      res.writeHead(404, MARKDOWN_HEADERS).end("not found");
      return;
    }

    res.writeHead(404, HTML_HEADERS).end(html);
  };
}
