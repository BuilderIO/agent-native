import { defineConfig, mergeConfig } from "vitest/config";

import baseConfig from "../../vitest.shared";
import { guideSplitPlugin } from "./app/vite-guide-split-plugin";
import { taskCodePlugin } from "./app/vite-task-code";

export default mergeConfig(
  baseConfig,
  defineConfig({
    plugins: [
      taskCodePlugin(),
      guideSplitPlugin({ swap: false }),
      {
        name: "docs-test-markdown-inventory",
        resolveId(id) {
          if (id === "virtual:docs-markdown-inventory") return `\0${id}`;
        },
        load(id) {
          if (id === "\0virtual:docs-markdown-inventory") {
            return `export default ["docs/actions-overview.md", "examples/self-hosted-chat/README.md"];`;
          }
        },
      },
    ],
    test: {
      passWithNoTests: true,
      exclude: [
        "**/node_modules/**",
        "**/dist/**",
        "**/.output/**",
        "**/.{idea,git,cache,output,temp}/**",
      ],
    },
  }),
);
