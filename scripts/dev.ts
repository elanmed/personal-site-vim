import { execFileSync, spawn, type ChildProcess } from "node:child_process";

const WATCHERS = [
  {
    command: "npx",
    args: ["vite", "build", "--watch", "--emptyOutDir", "false"],
  },
  { command: "node", args: ["--watch-path=content", "scripts/build.ts"] },
  {
    command: "node",
    args: [
      "--watch-path=dist",
      "--watch-path=src/server",
      "src/server/server.ts",
    ],
  },
];

execFileSync(process.execPath, ["scripts/build.ts"], { stdio: "inherit" });

const children: ChildProcess[] = [];

for (const { command, args } of WATCHERS) {
  const child = spawn(command, args, { stdio: "inherit" });
  children.push(child);
  child.on("exit", (code) => {
    if (code === 0 || code === null) return;
    stop(1);
  });
}

process.on("SIGINT", () => {
  stop(0);
});
process.on("SIGTERM", () => {
  stop(0);
});

function stop(code: number): void {
  for (const child of children) child.kill();
  process.exitCode = code;
}
