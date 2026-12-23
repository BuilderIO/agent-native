import baseConfig from "@agent-native/core/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      environment: "node",
      include: [
        "actions/**/*.spec.ts",
        "server/**/*.spec.ts",
        "app/**/*.spec.tsx",
      ],
    },
  }),
);
