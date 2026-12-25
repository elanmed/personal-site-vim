export type GroupName =
  | "text"
  | `markup.heading.${1 | 2 | 3 | 4 | 5 | 6}`
  | "markup.strong"
  | "markup.italic"
  | "markup.raw"
  | "markup.link.label"
  | "markup.link.url"
  | "markup.quote"
  | "markup.list"
  | "punctuation.special"
  | "punctuation.delimiter"
  | "Cursor"
  | "StatusLine";

export interface Char {
  ch: string;
  group: GroupName;
  link?: string;
}

export type Line = Char[];

export interface Document {
  lines: Line[];
}

export interface Page {
  title: string;
  description: string;
  lines: Line[];
}
