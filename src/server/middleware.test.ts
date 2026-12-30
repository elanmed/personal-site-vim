import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  restrictedToDir,
  runMiddleware,
  sendFile,
  serveFile,
  serveStatic,
  withSupportedMethods,
  type Context,
  type Middleware,
} from "#src/server/middleware.ts";
import {
  StubResponse,
  makeContext,
  setupTestContext,
  testFs,
} from "#src/server/test-helpers.ts";

const dir = "/assets";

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
  testFs._files.set("/assets/photo.jpg", "jpeg-bytes");
  testFs._files.set("/assets/photo.png", "png-bytes");
  testFs._files.set("/assets/photo.webp", "webp-bytes");
  testFs._files.set("/assets/resume.pdf", "pdf-bytes");
  testFs._files.set("/site/favicon.svg", "<svg/>");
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
      makeContext(new StubResponse(), { file: "app.js" }),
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
    ])(makeContext(new StubResponse(), { file: "app.js" }));

    assert.deepEqual(calls, ["a", "stop"]);
  });

  it("leaves an already-ended response alone", async () => {
    const res = new StubResponse();

    await runMiddleware([
      (ctx, next) => {
        ctx.res.writeHead(200).end("ok");
        return next();
      },
    ])(makeContext(res, { file: "app.js" }));

    assert.equal(res.status, 200);
    assert.equal(res.body, "ok");
  });
});

describe("#withSupportedMethods", () => {
  it("calls next when the method is supported", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "app.js", method: "GET" });

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), true);
    assert.equal(res.status, undefined);
  });

  it("405s when the method is not supported", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "app.js", method: "POST" });

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), false);
    assert.equal(res.status, 405);
  });

  it("calls next for HEAD and OPTIONS", async () => {
    for (const method of ["HEAD", "OPTIONS"]) {
      const res = new StubResponse();
      const ctx = makeContext(res, { file: "app.js", method: method });

      assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), true);
      assert.equal(res.status, undefined);
    }
  });

  it("405s when the request has no method", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "app.js", method: null });

    assert.equal(await runOne(withSupportedMethods(["GET"]), ctx), false);
    assert.equal(res.status, 405);
  });
});

describe("#restrictedToDir", () => {
  it("resolves a path inside the directory and calls next", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "app.js" });

    assert.equal(await runOne(restrictedToDir(dir), ctx), true);
    assert.equal(ctx.filePath, "/assets/app.js");
  });

  it("allows a nested path inside the directory", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "nested/app.js" });

    assert.equal(await runOne(restrictedToDir(dir), ctx), true);
    assert.equal(ctx.filePath, "/assets/nested/app.js");
  });

  it("404s when the path escapes the directory", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "../server.ts" });

    assert.equal(await runOne(restrictedToDir(dir), ctx), false);
    assert.equal(res.status, 404);
  });

  it("404s when the path is the directory itself", async () => {
    for (const file of ["", "."]) {
      const res = new StubResponse();
      const ctx = makeContext(res, { file: file });

      assert.equal(await runOne(restrictedToDir(dir), ctx), false);
      assert.equal(res.status, 404);
    }
  });
});

describe("#sendFile", () => {
  it("writes the file with a content type from its extension", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, {
      file: "app.js",
      filePath: "/assets/app.js",
    });

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 200);
    assert.equal(
      res.headers?.["content-type"],
      "text/javascript; charset=utf-8",
    );
    assert.equal(res.body, "console.log(1)");
  });

  it("writes an image content type from a jpeg, png or webp extension", async () => {
    for (const { file, type } of [
      { file: "photo.jpg", type: "image/jpeg" },
      { file: "photo.png", type: "image/png" },
      { file: "photo.webp", type: "image/webp" },
    ]) {
      const res = new StubResponse();
      const ctx = makeContext(res, {
        file: file,
        filePath: `/assets/${file}`,
      });

      await sendFile()(ctx, () => Promise.resolve());

      assert.equal(res.status, 200);
      assert.equal(res.headers?.["content-type"], type);
    }
  });

  it("writes the pdf content type for a pdf extension", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, {
      file: "resume.pdf",
      filePath: "/assets/resume.pdf",
    });

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 200);
    assert.equal(res.headers?.["content-type"], "application/pdf");
  });

  it("falls back to octet-stream for an unknown extension", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, {
      file: "blob.bin",
      filePath: "/assets/blob.bin",
    });

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 200);
    assert.equal(res.headers?.["content-type"], "application/octet-stream");
  });

  it("writes the extra headers it was given (§8.4)", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, {
      file: "app.js",
      filePath: "/assets/app.js",
    });

    await sendFile({ headers: { "cache-control": "no-cache" } })(ctx, () =>
      Promise.resolve(),
    );

    assert.deepEqual(res.headers, {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "no-cache",
    });
  });

  it("calls next when the file is missing (§8.2)", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, {
      file: "nope.js",
      filePath: "/assets/nope.js",
    });

    assert.equal(await runOne(sendFile(), ctx), true);
    assert.equal(res.status, undefined);
  });

  it("500s when the read fails for another reason", async () => {
    const res = new StubResponse();
    const ctx = makeContext(res, { file: "app.js", filePath: dir });

    await sendFile()(ctx, () => Promise.resolve());

    assert.equal(res.status, 500);
  });

  it("500s when no path was resolved", async () => {
    const res = new StubResponse();

    await sendFile()(makeContext(res, { file: "app.js" }), () =>
      Promise.resolve(),
    );

    assert.equal(res.status, 500);
  });
});

describe("#serveStatic", () => {
  it("serves the file through the whole chain when the method is GET", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(makeContext(res, { file: "style.css" }));

    assert.equal(res.status, 200);
    assert.equal(res.headers?.["content-type"], "text/css; charset=utf-8");
    assert.equal(res.body, "body {}");
  });

  it("405s a non-GET before touching the file", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(
      makeContext(res, { file: "style.css", method: "POST" }),
    );

    assert.equal(res.status, 405);
  });

  it("404s a traversal (§8.1)", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(makeContext(res, { file: "../server.ts" }));

    assert.equal(res.status, 404);
  });

  it("writes nothing when the file is missing (§8.2)", async () => {
    const res = new StubResponse();

    await serveStatic(dir)(makeContext(res, { file: "nope.js" }));

    assert.equal(res.status, undefined);
  });

  it("adds the headers it was given to the file response (§8.4)", async () => {
    const res = new StubResponse();

    await serveStatic(dir, { headers: { "cache-control": "no-cache" } })(
      makeContext(res, { file: "style.css" }),
    );

    assert.deepEqual(res.headers, {
      "content-type": "text/css; charset=utf-8",
      "cache-control": "no-cache",
    });
  });
});

describe("#serveFile", () => {
  it("serves the one file with the headers it was given (§8.4)", async () => {
    const res = new StubResponse();

    await serveFile("/site/favicon.svg", {
      headers: { "cache-control": "no-cache" },
    })(makeContext(res, { file: "" }));

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "image/svg+xml",
      "cache-control": "no-cache",
    });
    assert.equal(res.body, "<svg/>");
  });

  it("405s a non-GET", async () => {
    const res = new StubResponse();

    await serveFile("/site/favicon.svg")(
      makeContext(res, { file: "", method: "POST" }),
    );

    assert.equal(res.status, 405);
  });

  it("writes nothing when the file is missing (§8.2)", async () => {
    const res = new StubResponse();

    await serveFile("/site/nope.svg")(makeContext(res, { file: "" }));

    assert.equal(res.status, undefined);
  });
});
