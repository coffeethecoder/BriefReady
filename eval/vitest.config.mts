import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../", import.meta.url)) } },
  test: {
    root: fileURLToPath(new URL("../", import.meta.url)),
    include: ["eval/run.ts", "eval/suggest.ts"],
    testTimeout: 1_800_000,
    silent: false,
  },
});
