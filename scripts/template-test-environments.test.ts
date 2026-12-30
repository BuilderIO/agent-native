import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const expected = {
  content: ["happy-dom", "jsdom"],
  assets: ["happy-dom"],
};

it("templates declare their Vitest environments as direct devDependencies", () => {
  for (const [template, environments] of Object.entries(expected)) {
    const pkg = JSON.parse(
      readFileSync(
        new URL(`../templates/${template}/package.json`, import.meta.url),
        "utf8",
      ),
    ) as { devDependencies?: Record<string, string> };

    for (const environment of environments) {
      assert.ok(
        pkg.devDependencies?.[environment],
        `${template} must declare ${environment} in devDependencies`,
      );
    }
  }
});
