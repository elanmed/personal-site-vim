import { createServer } from "node:http";
import { createRequestHandler } from "#src/server/handler.ts";

const port = 3000;
const handle = createRequestHandler();

const server = createServer((request, response) => {
  handle(request, response).catch((error: unknown) => {
    console.error(error);
    if (response.writableEnded) return;
    response.writeHead(500).end();
  });
});

server.listen(port, () => {
  console.log(`server listening on http://localhost:${String(port)}`);
});
