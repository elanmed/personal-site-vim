import { createServer } from "node:http";
import { join } from "node:path";
import {
  restrictedToDir,
  runMiddleware,
  sendFile,
  withSupportedMethods,
} from "#src/middleware.ts";
import { root } from "#src/root.ts";
import { isNullish } from "#src/utils.ts";

const port = 3000;
const distDir = join(root, "dist");
const assetsDir = join(distDir, "assets");

const serveAsset = runMiddleware([
  withSupportedMethods(["GET"]),
  restrictedToDir(assetsDir),
  sendFile(),
]);

const matchers = [
  {
    pattern: new URLPattern({ pathname: "/assets/:file" }),
    handle: serveAsset,
  },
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
