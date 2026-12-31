import { z } from "zod";

const groupNames = [
  "text",
  "markup.heading.1",
  "markup.heading.2",
  "markup.heading.3",
  "markup.heading.4",
  "markup.heading.5",
  "markup.heading.6",
  "markup.strong",
  "markup.italic",
  "markup.raw",
  "markup.link.label",
  "markup.link.url",
  "markup.quote",
  "markup.list",
  "punctuation.special",
  "punctuation.delimiter",
  "keyword",
  "string",
  "comment",
  "constant.numeric",
  "function",
  "type",
  "operator",
  "punctuation.bracket",
  "Cursor",
  "StatusLine",
] as const;

const nonEmptyString = z.string().min(1);

export const groupNameSchema = z.enum(groupNames);

export const mdCellSchema = z.object({
  ch: z.string().length(1),
  group: groupNameSchema,
  link: z.string().optional(),
  newTab: z.boolean().optional(),
});

export const pageSchema = z.object({
  title: nonEmptyString,
  description: nonEmptyString,
  lines: z.array(z.array(mdCellSchema)),
});

export const frontmatterSchema = z.object({
  title: nonEmptyString,
  description: nonEmptyString,
});

const indexSchema = z.number().int().min(0);

export const mdCursorSchema = z.object({
  mdRow: indexSchema,
  mdCol: indexSchema,
  desiredColumn: indexSchema,
});

export const themeSchema = z.enum(["dark", "light"]);

export const viewportTopSchema = z.object({
  route: nonEmptyString,
  mdRow: indexSchema,
  mdCol: indexSchema,
});

export function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length === 0
        ? issue.message
        : `${issue.path.join(".")}: ${issue.message}`,
    )
    .join(", ");
}
