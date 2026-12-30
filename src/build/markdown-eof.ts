import * as prettier from "prettier";

export async function formatMarkdown(
  source: string,
  filepath: string,
): Promise<string> {
  const config = await prettier.resolveConfig(filepath);
  const formatted = await prettier.format(source, { ...config, filepath });
  return `${formatted.trimEnd()}\n\n`;
}

export async function staleMarkdownFiles(
  files: string[],
  read: (path: string) => string,
): Promise<Record<string, string>> {
  const stale: Record<string, string> = {};
  for (const file of files) {
    const source = read(file);
    const expected = await formatMarkdown(source, file);
    if (source !== expected) {
      stale[file] = expected;
    }
  }
  return stale;
}
