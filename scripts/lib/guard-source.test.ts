import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasTestFileSuffix } from "./guard-source.ts";

void describe("hasTestFileSuffix", () => {
  void it("covers spec and test files in every package", () => {
    for (const rel of [
      "packages/core/src/db/pool-self-deadlock.spec.ts",
      "templates/clips/tests/recording-chapters-scroll.test.ts",
      "templates/content/app/hooks/use-documents.test.tsx",
      "templates/design/e2e/imported-html-export.spec.ts",
      "scripts/qa-deploy-paths-cloud.test.ts",
    ]) {
      assert.equal(hasTestFileSuffix(rel), true, rel);
    }
  });

  void it("skips source files and build output", () => {
    for (const rel of [
      "packages/core/src/db/client.ts",
      "packages/core/src/testing/cpu-time.ts",
      "packages/core/dist/db/client.spec.js",
      "templates/content/node_modules/x/a.test.ts",
    ]) {
      assert.equal(hasTestFileSuffix(rel), false, rel);
    }
  });
});
