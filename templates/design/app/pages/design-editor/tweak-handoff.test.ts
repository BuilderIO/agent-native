import { describe, expect, it } from "vitest";

import {
  formatTweakHandoffPrompt,
  getTokenHandoffChanges,
  getTweakHandoffChanges,
} from "./tweak-handoff";

const tweaks = [
  {
    id: "hero-gap",
    label: "Hero gap",
    type: "range",
    defaultValue: 24,
    cssVar: "--hero-gap",
  },
] as never[];

describe("remix tweak handoff", () => {
  it("reports old and new values and the target CSS variable", () => {
    const changes = getTweakHandoffChanges({
      tweaks,
      before: { "hero-gap": 24 },
      after: { "hero-gap": 40 },
    });
    expect(changes).toEqual([
      {
        id: "hero-gap",
        label: "Hero gap",
        oldValue: 24,
        newValue: 40,
        cssVar: "--hero-gap",
      },
    ]);
    expect(
      formatTweakHandoffPrompt({
        designId: "design-1",
        changes,
        sourceFiles: ["src/hero.tsx"],
      }),
    ).toContain("CSS variable: `--hero-gap`");
    expect(
      formatTweakHandoffPrompt({
        designId: "design-1",
        changes,
        sourceFiles: ["src/hero.tsx"],
      }),
    ).toContain("src/hero.tsx");
  });

  it("does not offer a handoff when values match the loaded baseline", () => {
    expect(
      getTweakHandoffChanges({
        tweaks,
        before: { "hero-gap": 24 },
        after: { "hero-gap": 24 },
      }),
    ).toEqual([]);
  });

  // oracle-change: direct --var selections left tweaks; tokens hand off from the token record
  it("ignores CSS-variable keys: design tokens are handed off from the token record", () => {
    expect(
      getTweakHandoffChanges({
        tweaks,
        before: { "hero-gap": 24 },
        after: { "hero-gap": 24, "--hero-gap": "40px" },
      }),
    ).toEqual([]);
  });

  it("reports token values the source has not confirmed", () => {
    expect(
      getTokenHandoffChanges({
        items: {
          "--brand-color": { value: "blue" },
          "--radius-card": { value: "8px" },
          "--space-4": { value: "16px" },
        },
        order: [],
        imports: [],
        baseline: { "--brand-color": "red", "--radius-card": "8px" },
      }),
    ).toEqual([
      {
        id: "--brand-color",
        label: "--brand-color",
        oldValue: "red",
        newValue: "blue",
        cssVar: "--brand-color",
      },
      {
        id: "--space-4",
        label: "--space-4",
        oldValue: "(source default)",
        newValue: "16px",
        cssVar: "--space-4",
      },
    ]);
  });
});
