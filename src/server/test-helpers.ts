import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { mock } from "node:test";
import {
  createVisitor,
  type MediaQueryListLike,
  type Visitor,
} from "#src/client/visitor.ts";
import type { KeyPress } from "#src/client/keys.ts";
import { fsDeps } from "#src/server/deps.ts";
import type { LinkContext } from "#src/server/links.ts";
import type { Context } from "#src/server/middleware.ts";
import type { MdRow, Page } from "#src/shared/types.ts";

interface FakeDirent {
  name: string;
  parentPath: string;
  isDirectory: () => boolean;
}

type ReadOptions = { encoding?: BufferEncoding | null } | BufferEncoding;

interface FakeFsDeps {
  _files: Map<string, string>;
  _dirs: Set<string>;
  _restore: () => void;
  mkdirSync: (path: string, options?: { recursive?: boolean }) => void;
  readFile: (path: string, options?: ReadOptions) => Promise<Buffer | string>;
  readFileSync: (path: string, options?: ReadOptions) => Buffer | string;
  readdirSync: (
    path: string,
    options?: { recursive?: boolean; withFileTypes?: boolean },
  ) => FakeDirent[];
  writeFileSync: (path: string, data: string | Buffer) => void;
}

const EXCLUDED_KEYS = ["_files", "_dirs", "_restore"];

export function lineOf(text: string): MdRow {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

export function makeErrnoError(
  code: string,
  message = code,
): NodeJS.ErrnoException {
  const err = new Error(message) as NodeJS.ErrnoException;
  err.code = code;
  return err;
}

function makeFakeFsDeps(): FakeFsDeps {
  const _files = new Map<string, string>();
  const _dirs = new Set<string>();

  function read(path: string, options?: ReadOptions): Buffer | string {
    if (_dirs.has(path)) {
      throw makeErrnoError(
        "EISDIR",
        `EISDIR: illegal operation on a directory: ${path}`,
      );
    }

    const content = _files.get(path);

    if (content === undefined) {
      throw makeErrnoError("ENOENT", `ENOENT: no such file: ${path}`);
    }

    return typeof options === "string" ? content : Buffer.from(content);
  }

  return {
    _files,
    _dirs,
    mkdirSync: (path, options) => {
      if (options?.recursive !== true) {
        _dirs.add(path);
        return;
      }

      let current = path;

      while (current !== "/" && current !== "") {
        _dirs.add(current);
        current = dirname(current);
      }
    },
    readFile: (path, options) =>
      new Promise((resolve, reject) => {
        try {
          resolve(read(path, options));
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      }),
    readFileSync: (path, options) => read(path, options),
    readdirSync: (path, options) => {
      const prefix = join(path, "/");

      return [..._files.keys(), ..._dirs]
        .filter((entryPath) => entryPath.startsWith(prefix))
        .map((entryPath) => {
          const separator = entryPath.lastIndexOf("/");

          return {
            name: entryPath.slice(separator + 1),
            parentPath: entryPath.slice(0, separator),
            isDirectory: () => _dirs.has(entryPath),
          };
        })
        .filter(
          (entry) => options?.recursive === true || entry.parentPath === path,
        );
    },
    writeFileSync: (path, data) => {
      const parent = dirname(path);

      if (!_dirs.has(parent)) {
        throw makeErrnoError("ENOENT", `ENOENT: no such directory: ${parent}`);
      }

      _files.set(path, data.toString());
    },
    _restore: () => {
      _files.clear();
      _dirs.clear();
    },
  };
}

export function fakeStorage(entries: [string, string][] = []) {
  const items = new Map<string, string>(entries);
  const writes: [string, string][] = [];

  return {
    writes,
    getItem(key: string) {
      return items.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      items.set(key, value);
      writes.push([key, value]);
    },
  };
}

export interface FakePointerQuery {
  matchMedia: (query: string) => MediaQueryListLike;
  changePointer: (coarse: boolean) => void;
  listenerCount: () => number;
}

export function fakePointerQuery(coarse: boolean): FakePointerQuery {
  const listeners = new Set<() => void>();
  const list: MediaQueryListLike = {
    matches: coarse,
    addEventListener: (_type, listener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type, listener) => {
      listeners.delete(listener);
    },
  };

  return {
    matchMedia: () => list,
    changePointer: (next) => {
      list.matches = next;
      for (const listener of Array.from(listeners)) listener();
    },
    listenerCount: () => listeners.size,
  };
}

export interface FakeVisitorOptions {
  storage?: ReturnType<typeof fakeStorage>;
  coarse?: boolean;
}

export function fakeVisitor(options: FakeVisitorOptions = {}): Visitor {
  return createVisitor({
    storage: options.storage ?? fakeStorage(),
    matchMedia: fakePointerQuery(options.coarse === true).matchMedia,
  });
}

export interface FakeScrollBox {
  scrollTop: number;
  smoothScrolls: { top: number; behavior: string }[];
  scrollTo: (options: { top: number; behavior: "smooth" }) => void;
}

export function fakeScrollBox(scrollTop: number): FakeScrollBox {
  const smoothScrolls: { top: number; behavior: string }[] = [];
  const scroll: FakeScrollBox = {
    scrollTop,
    smoothScrolls,
    scrollTo: (options) => {
      smoothScrolls.push(options);
      scroll.scrollTop = options.top;
    },
  };

  return scroll;
}

export interface FakeKeyEvent extends KeyPress {
  repeat: boolean;
  defaultPrevented: boolean;
  preventDefault: () => void;
}

export function fakeKeyEvent(
  key: string,
  options: { repeat?: boolean; ctrlKey?: boolean } = {},
): FakeKeyEvent {
  const event: FakeKeyEvent = {
    key,
    ctrlKey: options.ctrlKey === true,
    metaKey: false,
    altKey: false,
    repeat: options.repeat === true,
    defaultPrevented: false,
    preventDefault: () => {
      event.defaultPrevented = true;
    },
  };

  return event;
}

export interface FakeTimers {
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (id: number) => void;
  pendingDelays: () => number[];
  runPending: () => void;
}

interface Timer {
  callback: () => void;
  delayMs: number;
}

function fakeTimers(): FakeTimers {
  let nextId = 1;
  const pending = new Map<number, Timer>();

  return {
    setTimeout: (callback, delayMs) => {
      const id = nextId;
      nextId += 1;
      pending.set(id, { callback, delayMs });
      return id;
    },
    clearTimeout: (id) => {
      pending.delete(id);
    },
    pendingDelays: () => Array.from(pending.values(), (timer) => timer.delayMs),
    runPending: () => {
      const timers = Array.from(pending.values());
      pending.clear();
      for (const timer of timers) timer.callback();
    },
  };
}

export interface FakeEventTarget<Event> {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  removeEventListener: (type: string, listener: (event: Event) => void) => void;
  fire: (type: string, event?: Event) => void;
  listenerTypes: () => string[];
}

export type FakeSignalTarget = FakeEventTarget<undefined>;

export interface FakeScrollTarget extends FakeSignalTarget {
  scrollTop: number;
}

export interface FakeBrowser {
  container: FakeEventTarget<FakeKeyEvent>;
  scroll: FakeScrollTarget;
  glideTarget: FakeSignalTarget;
  timers: FakeTimers;
  storage: ReturnType<typeof fakeStorage>;
  visitor: Visitor;
}

export interface FakeBrowserOptions {
  coarse?: boolean;
}

function fakeEventTarget<Event>(): FakeEventTarget<Event> {
  const listeners = new Map<string, ((event: Event) => void)[]>();

  return {
    addEventListener: (type, listener) => {
      const existing = listeners.get(type);
      if (existing === undefined) {
        listeners.set(type, [listener]);
        return;
      }

      listeners.set(type, [...existing, listener]);
    },
    removeEventListener: (type, listener) => {
      const existing = listeners.get(type);
      if (existing === undefined) return;

      listeners.set(
        type,
        existing.filter((entry) => entry !== listener),
      );
    },
    fire: (type, event) => {
      const existing = listeners.get(type);
      if (existing === undefined) return;

      for (const listener of Array.from(existing)) listener(event as Event);
    },
    listenerTypes: () =>
      Array.from(listeners.entries())
        .filter(([, entries]) => entries.length > 0)
        .map(([type]) => type),
  };
}

export function fakeBrowser(options: FakeBrowserOptions = {}): FakeBrowser {
  const storage = fakeStorage();
  const scroll = fakeEventTarget<undefined>();

  return {
    container: fakeEventTarget<FakeKeyEvent>(),
    scroll: {
      scrollTop: 0,
      addEventListener: scroll.addEventListener,
      removeEventListener: scroll.removeEventListener,
      fire: scroll.fire,
      listenerTypes: scroll.listenerTypes,
    },
    glideTarget: fakeEventTarget<undefined>(),
    timers: fakeTimers(),
    storage,
    visitor: fakeVisitor({ storage, coarse: options.coarse === true }),
  };
}

export const testFs = makeFakeFsDeps();

export const testRoutes = new Set(["/", "/about", "/blog", "/blog/post"]);

export const testPublicFiles = new Set(["/blog/spiderman-2099.jpg"]);

export function testLinkContext(
  relPath: string,
  routeTable: ReadonlySet<string> = testRoutes,
): LinkContext {
  return { relPath, routeTable, publicFiles: testPublicFiles };
}

export function setupTestContext(): void {
  testFs._restore();

  for (const key of Object.keys(testFs)) {
    if (EXCLUDED_KEYS.includes(key)) continue;

    mock.method(
      fsDeps,
      key as keyof typeof fsDeps,
      testFs[key as keyof typeof testFs] as never,
    );
  }
}

export class StubResponse {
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

export function makeRequest({
  method = "GET",
  url,
  accept,
}: {
  method?: string | null;
  url?: string | undefined;
  accept?: string | undefined;
}): IncomingMessage {
  return {
    method: method ?? undefined,
    url,
    headers: accept === undefined ? {} : { accept },
  } as unknown as IncomingMessage;
}

export function makeResponse(res: StubResponse): ServerResponse {
  return res as unknown as ServerResponse;
}

export function makeContext(
  res: StubResponse,
  options: {
    file: string;
    method?: string | null;
    accept?: string;
    filePath?: string;
  },
): Context {
  const req = makeRequest({
    method: options.method === undefined ? "GET" : options.method,
    accept: options.accept,
  });
  const response = makeResponse(res);

  if (options.filePath === undefined) {
    return { req, res: response, file: options.file };
  }

  return {
    req,
    res: response,
    file: options.file,
    filePath: options.filePath,
  };
}

export const testShell = `<!doctype html>
<html lang="en">
  <head>
    <!--page-title-->
    <!--page-head-->
  </head>
  <body>
    <!--page-body-->
  </body>
</html>
`;

export const testPage: Page = {
  title: "Personal site",
  description: "A site",
  lines: [[{ ch: "#", group: "text" }]],
};

export const testScreenReaderDocument = "<h1>Personal site</h1>";

export const testMarkdown = `---
title: Personal site
description: A site
---

# Personal site
`;

export function writtenFile(path: string): string {
  const content = testFs._files.get(path);
  assert.ok(content !== undefined);

  return content;
}

export function writtenPage(path: string): Page {
  return JSON.parse(writtenFile(path)) as Page;
}
