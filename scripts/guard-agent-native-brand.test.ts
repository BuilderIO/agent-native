import { describe, expect, it } from "vitest";

import { findBrandViolations } from "./guard-agent-native-brand.js";

describe("agent-native brand guard", () => {
  it("preserves upstream patches and attribution but still checks mod descriptions", () => {
    const spaced = ["Agent", "Native"].join(" ");
    expect(
      findBrandViolations([
        { path: "mods/app/example/changes.patch", text: "+" + spaced },
        {
          path: "mods/app/example/mod.json",
          text: `"author": "${spaced}",\n"description": "${spaced}"`,
        },
        { path: "mods/README.md", text: spaced },
      ]),
    ).toEqual(["mods/app/example/mod.json:2", "mods/README.md:1"]);
  });

  it("rejects spaced and incorrectly cased brand copy", () => {
    const spaced = ["Agent", "Native"].join(" ");
    const wrongTitleCase = ["Agent", "native"].join("-");

    expect(
      findBrandViolations([
        {
          path: "fixture.ts",
          text: `${spaced} and ${wrongTitleCase}`,
        },
      ]),
    ).toEqual(["fixture.ts:1"]);
  });

  it("allows canonical copy, technical identifiers, and legacy asset aliases", () => {
    const legacyAsset = ["Agent", "Native"].join(" ") + " Nightly-arm64.dmg";

    expect(
      findBrandViolations([
        {
          path: "fixture.ts",
          text: [
            "Agent-Native",
            "AgentNative",
            "AGENT_NATIVE",
            "agentnative://oauth-complete",
            legacyAsset,
          ].join("\n"),
        },
      ]),
    ).toEqual([]);
  });

  it("rejects colored brand SVG paint and allows monochrome paint", () => {
    expect(
      findBrandViolations([
        {
          path: "public/agent-native-icon-light.svg",
          text: '<path fill="#11aaFF" />',
        },
        {
          path: "public/agent-native-logo-dark.svg",
          text: '<path fill="#eee" /><path fill="currentColor" />',
        },
        { path: "public/illustration.svg", text: '<path fill="#11aaFF" />' },
      ]),
    ).toEqual(["public/agent-native-icon-light.svg:1"]);
  });

  it("allows reviewed non-brand fixture exceptions", () => {
    const malformedOcr = ["agent", "native"].join(" ") + " conlent";

    expect(
      findBrandViolations([
        {
          path: "fixture.rs",
          text: `// agent-native-brand-ok: intentional OCR near miss\n${malformedOcr}`,
        },
      ]),
    ).toEqual([]);
  });
});
