import type { z } from "zod";
import type {
  groupNameSchema,
  mdCellSchema,
  pageSchema,
} from "#src/shared/schema.ts";

export type GroupName = z.infer<typeof groupNameSchema>;

export type MdCell = Readonly<z.infer<typeof mdCellSchema>>;

export type ScreenCell = MdCell;

export type MdLine = MdCell[];

export interface Document {
  lines: MdLine[];
}

export type Page = z.infer<typeof pageSchema>;
