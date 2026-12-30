import { transformAsync } from "@babel/core";
import reactCompiler from "babel-plugin-react-compiler";
import type {
  Logger,
  LoggerEvent,
  PluginOptions,
} from "babel-plugin-react-compiler";
import type { Plugin } from "vite";
import { assertAtBuildtime } from "#src/shared/asserts.ts";

const CLIENT_DIR = "src/client";

function eventDetail(event: LoggerEvent): string {
  if (event.kind === "CompileError" || event.kind === "CompileDiagnostic") {
    return ` — ${event.detail.reason}`;
  }
  if (event.kind === "CompileSkip") return ` — ${event.reason}`;
  if (event.kind === "CompileSuccess") return ` — ${event.fnName ?? ""}`;

  return "";
}

function logCompileEvent(filename: string | null, event: LoggerEvent): void {
  const loc = event.kind === "Timing" ? null : event.fnLoc;
  const position =
    loc === null
      ? ""
      : `:${String(loc.start.line)}:${String(loc.start.column)}`;
  const message = `[react-compiler] ${event.kind} ${filename ?? ""}${position}${eventDetail(event)}`;
  const log =
    event.kind === "CompileError" || event.kind === "CompileDiagnostic"
      ? console.error
      : event.kind === "CompileSkip"
        ? console.warn
        : console.log;

  log(message);
}

const COMPILER_OPTIONS: PluginOptions = {
  panicThreshold: "all_errors",
  logger: { logEvent: logCompileEvent } satisfies Logger,
};

export async function compileClientModule(
  source: string,
  filename: string,
): Promise<string> {
  const result = await transformAsync(source, {
    filename,
    sourceType: "module",
    babelrc: false,
    configFile: false,
    parserOpts: {
      plugins: filename.endsWith(".tsx")
        ? ["typescript", "jsx"]
        : ["typescript"],
    },
    plugins: [[reactCompiler, COMPILER_OPTIONS]],
  });
  const code = result?.code ?? null;
  assertAtBuildtime(code !== null);

  return code;
}

function modulePathOf(id: string): string {
  const queryAt = id.indexOf("?");
  return queryAt === -1 ? id : id.slice(0, queryAt);
}

export function clientModulePath(id: string, clientDir: string): string | null {
  const path = modulePathOf(id);
  if (!path.startsWith(clientDir)) return null;
  if (!path.endsWith(".ts") && !path.endsWith(".tsx")) return null;

  return path;
}

export function reactCompilerPlugin(): Plugin {
  let clientDir = "";

  return {
    name: "react-compiler",
    enforce: "pre",
    configResolved(config) {
      clientDir = `${config.root}/${CLIENT_DIR}/`;
    },
    async transform(code, id) {
      const path = clientDir === "" ? null : clientModulePath(id, clientDir);
      if (path === null) return null;

      return { code: await compileClientModule(code, path), map: null };
    },
  };
}
