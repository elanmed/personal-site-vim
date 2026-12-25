import type { z } from "zod";
import type {
  charSchema,
  groupNameSchema,
  pageSchema,
} from "#src/shared/schema.ts";

export type GroupName = z.infer<typeof groupNameSchema>;

export type Char = Readonly<z.infer<typeof charSchema>>;

export type Line = Char[];

export interface Document {
  lines: Line[];
}

export type Page = z.infer<typeof pageSchema>;
