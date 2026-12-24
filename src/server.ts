import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const port = 3000;
const distDir = fileURLToPath(new URL("../dist", import.meta.url));
const indexFile = join(distDir, "index.html");
const htmlType = "text/html; charset=utf-8";

const contentTypes: Record<string, string> = {
  ".html": htmlType,
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

function responseFor(url: string | undefined): { file: string; type: string } {
  if (url?.startsWith("/assets/") === true) {
    const name = url.slice("/assets/".length);
    if (name !== "" && basename(name) === name) {
      const file = join(distDir, "assets", name);
      if (existsSync(file)) {
        const type = contentTypes[extname(file)] ?? "application/octet-stream";
        return { file, type };
      }
    }
  }

  return { file: indexFile, type: htmlType };
}

const server = createServer((request, response) => {
  const { file, type } = responseFor(request.url);

  if (!existsSync(file)) {
    response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    response.end("missing build output: run npm run build\n");
    return;
  }

  response.writeHead(200, { "content-type": type });
  response.end(readFileSync(file));
});

server.listen(port, () => {
  console.log(`server listening on http://localhost:${String(port)}`);
});
