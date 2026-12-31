import { buildContent } from "#src/server/content-build.ts";
import {
  MARKDOWN_DIR,
  PAGES_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";

buildContent();

console.log(`wrote ${PAGES_DIR}`);
console.log(`wrote ${MARKDOWN_DIR}`);
console.log(`wrote ${SCREEN_READER_DIR}`);
