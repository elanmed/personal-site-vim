import { createServer } from "node:http";
import { buildPageRoutes } from "#src/page-routes.ts";
import { serveStatic, type Matcher } from "#src/middleware.ts";
import { ASSETS_DIR } from "#src/paths.ts";
import { isNullish } from "#src/utils.ts";

const port = 3000;
const serveAsset = serveStatic(ASSETS_DIR);

const matchers: Matcher[] = [
  {
    pattern: new URLPattern({ pathname: "/assets/:file" }),
    handle: serveAsset,
  },
  ...buildPageRoutes(),
];

const server = createServer((request, response) => {
  if (isNullish(request.url)) {
    response.writeHead(500).end();
    return;
  }

  for (const { pattern, handle } of matchers) {
    const match = pattern.exec(request.url, "http://localhost");
    if (match === null) continue;

    handle({
      req: request,
      res: response,
      file: match.pathname.groups["file"] ?? "",
    }).catch((error: unknown) => {
      console.error(error);
      if (response.writableEnded) return;
      response.writeHead(500).end();
    });

    return;
  }

  response.writeHead(404).end();
});

server.listen(port, () => {
  console.log(`server listening on http://localhost:${String(port)}`);
});
