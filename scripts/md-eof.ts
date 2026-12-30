import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { staleMarkdownFiles } from "#src/build/markdown-eof.ts";

const mode = process.argv[2];
if (mode !== "write" && mode !== "check") {
  console.error("Usage: node scripts/md-eof.ts <write|check>");
  process.exit(1);
}

const files = execFileSync("git", ["ls-files", "*.md"], { encoding: "utf8" })
  .split("\n")
  .filter((line) => line !== "");
const stale = await staleMarkdownFiles(files, (path) =>
  readFileSync(path, "utf8"),
);
const staleFiles = Object.keys(stale);

if (mode === "write") {
  for (const [file, expected] of Object.entries(stale)) {
    writeFileSync(file, expected);
  }
  console.log("formatted markdown files:", staleFiles.length);
} else if (staleFiles.length > 0) {
  console.error("Markdown files not formatted with two trailing newlines:");
  console.error(staleFiles.join("\n"));
  process.exit(1);
} else {
  console.log("All markdown files are formatted with two trailing newlines");
}
