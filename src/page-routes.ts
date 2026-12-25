import { extname, join, relative } from "node:path";
import { fsDeps } from "./deps";
import { PAGES_DIR } from "./paths";
import { type Matcher } from "./middleware";
import type { Page } from "./types";

// Runs at buildtime so expected to throw loudly
export function buildPageRoutes(): Matcher[] {
  const routeNames = new Set<string>();
  const matchers: Matcher[] = [];
  for (const entry of fsDeps.readdirSync(PAGES_DIR, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (entry.isDirectory()) continue;
    if (extname(entry.name) !== ".json") {
      throw new Error(
        `content/: only .json files are allowed, found ${entry.name}`,
      );
    }

    const abspath = join(entry.parentPath, entry.name);
    const relpath = relative(PAGES_DIR, abspath);
    let withoutExt = relpath.replace(/\.json$/, "");
    if (withoutExt.endsWith("/index")) {
      withoutExt = withoutExt
        .slice(0, withoutExt.indexOf("/index"))
        .concat("/");
    }

    if (routeNames.has(withoutExt)) throw new Error("");
    routeNames.add(withoutExt);

    // const json = JSON.parse(fsDeps.readFileSync(abspath).toString()) as Page;

    const matcher: Matcher = {
      pattern: new URLPattern({ pathname: withoutExt }),
      handle: (ctx) => {
        const html = renderShell();
        ctx.res
          .writeHead(200, {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-cache",
            vary: "Accept",
          })
          .end(html);
      },
    };
    matchers.push(matcher);
  }
  return matchers;
}
