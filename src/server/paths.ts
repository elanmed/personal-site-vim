import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const CONTENT_DIR = join(ROOT, "content");
export const PUBLIC_DIR = join(ROOT, "public");
export const DIST_DIR = join(ROOT, "dist");
export const ASSETS_DIR = join(DIST_DIR, "assets");
export const BLOG_DIR = join(DIST_DIR, "blog");
export const FONTS_DIR = join(DIST_DIR, "fonts");
export const PAGES_DIR = join(DIST_DIR, "pages");
export const MARKDOWN_DIR = join(DIST_DIR, "markdown");
export const SCREEN_READER_DIR = join(DIST_DIR, "screen-reader");
