import { defineConfig } from "vite";
import { redact } from "@tanstack/redact/vite";
import { reactCompilerPlugin } from "./src/build/react-compiler.ts";

export default defineConfig({
  plugins: [reactCompilerPlugin(), redact()],
});
