import { readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

export const fsDeps = { readFile, readdirSync, readFileSync };
