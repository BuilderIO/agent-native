import path from "node:path";

import baseConfig from "@agent-native/core/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  baseConfig,
  defineConfig({
    resolve: {
      dedupe: ["vitest"],
      alias: {
        "@": path.resolve(__dirname, "./app"),
        "@shared": path.resolve(__dirname, "./shared"),
      },
    },
    test: {
      server: { deps: { inline: ["@tanstack/oracles"] } },
      env: { DATABASE_URL: "pglite:memory" },
      css: { include: [/\.css\?(raw|inline)$/] },
      include: [
        "actions/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "app/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "shared/**/*.{test,spec}.?(c|m)[jt]s?(x)",
        "server/**/*.{test,spec}.?(c|m)[jt]s?(x)",
      ],
      exclude: ["**/node_modules/**", "**/.git/**", "**/dist/**", "**/.react-router/**"],
      hookTimeout: 30_000,
      setupFiles: [
        path.resolve(__dirname, "./server/test-setup-event-write-stamp.ts"),
      ],
      sequence: { setupFiles: "list" },
    },
  }),
);
