import { describe, expect, it } from "vitest";

import {
  migrateLegacyTokens,
  pendingTokenChanges,
  readTokenStore,
  tokenCssVars,
  withoutTokenKeys,
  writeTokenStore,
} from "./design-token-store";

const legacy = {
  tweaks: [{ id: "accent", cssVar: "--color-accent", defaultValue: "#fff" }],
  tweakSelections: {
    accent: "#111111",
    "--color-gray-950": "#0a0a0a",
    "--radius-card": 6,
  },
  tweakSourceBaseline: { "--color-gray-950": "#000000", accent: "#fff" },
  tokenTypes: { "--color-gray-950": "color", "--bogus": "not-a-type" },
  tokenOrder: ["--radius-card", "--color-gray-950"],
  tokenImportSources: { "--color-gray-950": "brand.css" },
  tokenImports: [{ id: "i1" }],
};

describe("design token store", () => {
  it("reads older data (selection keys plus sibling maps) as the same tokens", () => {
    expect(readTokenStore(legacy)).toEqual({
      items: {
        "--color-gray-950": {
          value: "#0a0a0a",
          type: "color",
          source: "brand.css",
        },
        "--radius-card": { value: "6px" },
      },
      order: ["--radius-card", "--color-gray-950"],
      imports: [{ id: "i1" }],
      baseline: { "--color-gray-950": "#000000" },
    });
  });

  it("migrates without losing a value and leaves tweaks alone", () => {
    const migrated = migrateLegacyTokens(legacy);
    expect(readTokenStore(migrated)).toEqual(readTokenStore(legacy));
    expect(migrated.tweakSelections).toEqual({ accent: "#111111" });
    expect(migrated.tweakSourceBaseline).toEqual({ accent: "#fff" });
    for (const key of [
      "tokenTypes",
      "tokenOrder",
      "tokenImportSources",
      "tokenImports",
    ]) {
      expect(migrated).not.toHaveProperty(key);
    }
    expect(migrateLegacyTokens(migrated)).toBe(migrated);
  });

  it("does not resurrect a deleted token from stale selection keys", () => {
    const store = readTokenStore(migrateLegacyTokens(legacy));
    const { "--radius-card": _gone, ...items } = store.items;
    const next = writeTokenStore(migrateLegacyTokens(legacy), {
      ...store,
      items,
    });
    expect(Object.keys(readTokenStore(next).items)).toEqual([
      "--color-gray-950",
    ]);
  });

  it("drops unsafe values and reports pending source changes", () => {
    const store = readTokenStore({
      tokens: {
        items: {
          "--ok": { value: "1px" },
          "--bad": { value: "red; color: blue" },
          "--new": { value: "2px" },
        },
        baseline: { "--ok": "0px" },
      },
    });
    expect(tokenCssVars(store)).toEqual({ "--ok": "1px", "--new": "2px" });
    expect(pendingTokenChanges(store)).toEqual([
      { cssVar: "--ok", oldValue: "0px", newValue: "1px" },
      { cssVar: "--new", oldValue: "(source default)", newValue: "2px" },
    ]);
  });

  it("strips token keys from a selection map", () => {
    expect(withoutTokenKeys({ accent: 1, "--x": "y" })).toEqual({ accent: 1 });
  });
});
