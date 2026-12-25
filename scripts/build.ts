import { buildContent } from "#src/content-build.ts";
import { MARKDOWN_DIR, PAGES_DIR } from "#src/paths.ts";

buildContent();

console.log(`wrote ${PAGES_DIR}`);
console.log(`wrote ${MARKDOWN_DIR}`);
