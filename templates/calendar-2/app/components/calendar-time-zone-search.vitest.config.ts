import path from "node:path";

import baseConfig from "@agent-native/core/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

// Scoped runner for the time-zone search specs. It keeps Vite's cache inside
// this checkout's ignored.tmp so the shared, symlinked node_modules cache
// stays read-only.
export default mergeConfig(
  baseConfig,
  defineConfig({
    root: path.resolve(__dirname, "../.."),
    cacheDir: path.resolve(__dirname, "../../../../.tmp/zone-search-vitest"),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, ".."),
        "@shared": path.resolve(__dirname, "../../shared"),
      },
    },
    test: {
      include: ["app/components/calendar-time-zone-search*.spec.ts"],
      exclude: ["**/node_modules/**", "**/e2e/**"],
    },
  }),
);
