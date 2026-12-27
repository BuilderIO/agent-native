// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { buildSearchIndex } from "./docs-content";
import { search } from "./SearchModal";

describe("docs search ranking", () => {
  it.each([
    ["skills", "/docs/skills/"],
    ["mods", "/docs/mods/"],
    ["install", "/docs/desktop/"],
    ["publish", "/docs/mod-cli-publish/"],
  ])("lists the right page first for %s", async (query, path) => {
    const results = search(query, await buildSearchIndex());
    expect(results.map((result) => result.path)[0]).toBe(path);
  });
});
