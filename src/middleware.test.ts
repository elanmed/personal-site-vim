import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  restrictedToDir,
  runMiddleware,
  sendFile,
  serveStatic,
  withSupportedMethods,
  type Context,
  type Middleware,
} from "#src/middleware.ts";
import { setupTestContext, testFs } from "#src/test-helpers.ts";

const dir = "/assets";

class StubResponse {
  status: number | undefined;
  headers: Record<string, string> | undefined;
  body: string | undefined;

  get writableEnded(): boolean {
    return this.body !== undefined;
  }

  writeHead(status: number, headers?: Record<string, string>): this {
    this.status = status;
    this.headers = headers;
    return this;
  }

  end(body?: string | Buffer): this {
    this.body = body?.toString() ?? "";
    return this;
  }
}

function makeRequest(method: string | undefined): IncomingMessage {
  return { method } as unknown as IncomingMessage;
}

function makeResponse(res: StubResponse): ServerResponse {
  return res as unknown as ServerResponse;
}

function context(
  res: StubResponse,
  file: string,
  method: string | null = "GET",
): Context {
  return {
    req: makeRequest(method ?? undefined),
    res: makeResponse(res),
    file,
  };
}

async function runOne(middleware: Middleware, ctx: Context): Promise<boolean> {
  let nextCalled = false;

  await middleware(ctx, () => {
    nextCalled = true;
    return Promise.resolve();
  });

  return nextCalled;
}

beforeEach(() => {
  setupTestContext();
  testFs._dirs.add(dir);
  testFs._files.set("/assets/app.js", "console.log(1)");
  testFs._files.set("/assets/style.css", "body {}");
  testFs._files.set("/assets/blob.bin", "?");
});

afterEach(() => {
  mock.restoreAll();
});

describe("#runMiddleware", () => {
  it("runs middleware in order when every one calls next", async () => {
    const calls: string[] = [];
    const record =
      (name: string): Middleware =>
      (_ctx, next) => {
        calls.push(name);
        return next();
      };

    await runMiddleware([record("a"), record("b"), record("c")])(
      context(new StubResponse(), "app.js"),
    );

    assert.deepEqual(calls, ["a", "b", "c"]);
  });

  it("stops the chain at a middleware that does not call next", async () => {
    const calls: string[] = [];

    await runMiddleware([
      (_ctx, next) => {
        calls.push("a");
        return next();
      },
      (ctx) => {
        calls.push("stop");
        ctx.res.writeHead(200).end();
      },
      (_ctx, next) => {
        calls.push("c");
        return next();
      },
    ])(context(new StubResponse(), "app.js"));

    assert.deepEqual(calls, ["a", "stop"]);
  });

  it("404s when the chain ends with nothing written", async () => {
    const res = new StubResponse();

    await runMiddleware([() => undefined])(context(res, "app.js"));

    assert.equal(res.status, 404);
  });

  it("leaves an already-ended response alone", async () => {
    const res = new StubResponse();

    await runMiddleware([
      (ctx, next) => {
        ctx.res.writeHead(200).end("ok");
        return next();
      },
    ])(context(res, "app.js"));

    assert.equal(res.status, 200);
    assert.equal(res.body, "ok");
  });
});

describe("#withSupportedMethods", () => {
  it("calls next when the method is supported", async () => {
    const res = new StubResponse();
    const ctx = context(res, "app.js", "GET");

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), true);
    assert.equal(res.status, undefined);
  });

  it("405s when the method is not supported", async () => {
    const res = new StubResponse();
    const ctx = context(res, "app.js", "POST");

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), false);
    assert.equal(res.status, 405);
  });

  it("calls next for HEAD and OPTIONS", async () => {
    for (const method of ["HEAD", "OPTIONS"]) {
      const res = new StubResponse();
      const ctx = context(res, "app.js", method);

      assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), true);
      assert.equal(res.status, undefined);
    }
  });

  it("405s when the request has no method", async () => {
    const res = new StubResponse();
    const ctx = context(res, "app.js", null);

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), false);
    assert.equal(res.status, 405);
  });
});

describe("#restrictedToDir", () => {
  it("resolves a path inside the directory and calls next", async () => {
    const res = new StubResponse();
    const ctx = context(res, "app.js");

    assert.equal(await runOne(restrictedToDir(dir), ctx), true);
    assert.equal(ctx.filePath, "/assets/app.js");
  });

  it("allows a nested path inside the directory", async () => {
    const res = new StubResponse();
    const ctx = context(res, "nested/app.js");

    assert.equal(await runOne(restrictedToDir(dir), ctx), true);
    assert.equal(ctx.filePath, "/assets/nested/app.js");
  });

  it("404s when the path escapes the directory", async () => {
    const res = new StubResponse();
    const ctx = context(res, "../server.ts");

    assert.equal(await runOne(restrictedToDir(dir), ctx), false);
    assert.equal(res.status, 404);
  });

  it("404s when the path is the directory itself", async () => {
    for (const file of ["", "."]) {
      const res = new StubResponse();
      const ctx = context(res, file);

      assert.equal(await runOne(restrictedToDir(dir), ctx), false);
      assert.equal(res.status, 404);
    }
  });
});

describe("#sendFile", () => {
  it("writes the file with a content type from its extension", async () => {
    const res = new StubResponse();
    const ctx = { ...context(res, "app.js"), filePath: "/assets/app.js" };

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 200);
    assert.equal(
      res.headers?.["content-type"],
      "text/javascript; charset=utf-8",
    );
    assert.equal(res.body, "console.log(1)");
  });

  it("falls back to octet-stream for an unknown extension", async () => {
    const res = new StubResponse();
    const ctx = { ...context(res, "blob.bin"), filePath: "/assets/blob.bin" };

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 200);
    assert.equal(res.headers?.["content-type"], "application/octet-stream");
  });

  it("404s when the file is missing", async () => {
    const res = new StubResponse();
    const ctx = { ...context(res, "nope.js"), filePath: "/assets/nope.js" };

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 404);
  });

  it("500s when the read fails for another reason", async () => {
    const res = new StubResponse();
    const ctx = { ...context(res, "app.js"), filePath: dir };

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 500);
  });

  it("500s when no path was resolved", async () => {
    const res = new StubResponse();

    await sendFile()(context(res, "app.js"), () => Promise.resolve());

    assert.equal(res.status, 500);
  });
});

describe("#serveStatic", () => {
  it("serves the file through the whole chain when the method is GET", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(context(res, "style.css"));

    assert.equal(res.status, 200);
    assert.equal(res.headers?.["content-type"], "text/css; charset=utf-8");
    assert.equal(res.body, "body {}");
  });

  it("405s a non-GET before touching the file", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(context(res, "style.css", "POST"));

    assert.equal(res.status, 405);
  });

  it("404s a traversal and a missing file", async () => {
    for (const file of ["../server.ts", "nope.js"]) {
      const res = new StubResponse();

      await serveStatic(dir)(context(res, file));

      assert.equal(res.status, 404);
    }
  });
});
