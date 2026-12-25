import { parse as parseYaml } from "yaml";
import { describeIssues, frontmatterSchema } from "#src/shared/schema.ts";

export interface Frontmatter {
  title: string;
  description: string;
}

export interface SplitFrontmatter {
  frontmatter: Frontmatter;
  body: string;
}

const FENCE = "---";

export function splitFrontmatter(raw: string): SplitFrontmatter {
  const lines = raw.split("\n");
  const first = lines[0];

  if (first !== FENCE) {
    throw new Error("missing frontmatter");
  }

  const closeIndex = lines.findIndex(
    (line, index) => index > 0 && line === FENCE,
  );

  if (closeIndex === -1) {
    throw new Error("frontmatter has no closing ---");
  }

  const yaml = lines.slice(1, closeIndex).join("\n");

  const bodyLines = lines.slice(closeIndex + 1);

  if (bodyLines[0] === "") {
    bodyLines.shift();
  }

  return {
    frontmatter: readFrontmatter(yaml),
    body: bodyLines.join("\n"),
  };
}

function readFrontmatter(yaml: string): Frontmatter {
  let data: unknown;

  try {
    data = parseYaml(yaml);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`malformed frontmatter: ${message}`, { cause: error });
  }

  const result = frontmatterSchema.safeParse(data);

  if (!result.success) {
    throw new Error(`invalid frontmatter: ${describeIssues(result.error)}`);
  }

  return result.data;
}
