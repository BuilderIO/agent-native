import path from "node:path";

import baseConfig from "@agent-native/core/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  baseConfig,
  defineConfig({
    resolve: {
      dedupe: ["vitest"],
      alias: {
        "@": path.resolve(__dirname, "app"),
        "@shared": path.resolve(__dirname, "shared"),
      },
    },
    test: {
      env: { DATABASE_URL: "pglite:memory" },
      setupFiles: ["./app/test-setup.ts"],
      include: [
        "actions/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "app/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "shared/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "server/**/*.{test,spec}.?(c|m)[jt]s?(x)",
      ],
      exclude: ["**/node_modules/**", "**/dist/**", "**/.react-router/**"],
    },
  }),
);
