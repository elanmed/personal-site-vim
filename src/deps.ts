import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

export const fsDeps = {
  mkdirSync,
  readFile,
  readdirSync,
  readFileSync,
  writeFileSync,
};
