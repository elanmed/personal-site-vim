import type { z } from "zod";
import type {
  groupNameSchema,
  mdCellSchema,
  pageSchema,
} from "#src/shared/schema.ts";

export type GroupName = z.infer<typeof groupNameSchema>;

export type MdCell = Readonly<z.infer<typeof mdCellSchema>>;

export type ScreenCell = MdCell;

export type MdRow = MdCell[];

export interface Document {
  lines: MdRow[];
}

export type Page = z.infer<typeof pageSchema>;

export interface LinkTarget {
  href: string;
  newTab: boolean;
}
