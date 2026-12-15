import { describe, expect, it } from "vitest";

import type { DesignToken } from "../edit-panel/design-color-tokens";
import {
  boundTokenVar,
  buildTokenFieldGroups,
  createdTokenName,
  createdTokenValue,
  isNumericDraft,
  normalizeCreatedTokenName,
  resolveTokenValue,
  tokenLibraries,
  tokenLibrary,
  tokenOptionMatchesDraft,
  unitlessTokenValue,
} from "./token-field-options";

const TOKENS: DesignToken[] = [
  { cssVar: "--space-1", value: "4px", type: "spacing" },
  { cssVar: "--space-14", value: "56px", type: "spacing" },
  { cssVar: "--space-page", value: "var(--space-14)", type: "spacing" },
  { cssVar: "--container-sm", value: "640px", type: "container" },
  { cssVar: "--font-size-xs", value: "12px", type: "font-size" },
  { cssVar: "--leading-tight", value: "1.2", type: "line-height" },
  { cssVar: "--tracking-tight", value: "-0.02em", type: "letter-spacing" },
  { cssVar: "--brand", value: "#0a6bd6", type: "color" },
];

describe("buildTokenFieldGroups", () => {
  it("lists only the accepted types, in the order given, aliases before scales", () => {
    const groups = buildTokenFieldGroups(TOKENS, ["container", "spacing"]);
    expect(
      groups.map((group) => [
        group.type,
        group.tier,
        group.options.map((o) => o.name),
      ]),
    ).toEqual([
      ["container", "primitive", ["container-sm"]],
      ["spacing", "semantic", ["space-page"]],
      ["spacing", "primitive", ["space-1", "space-14"]],
    ]);
  });

  it("shows exact names and unitless resolved values", () => {
    expect(buildTokenFieldGroups(TOKENS, ["spacing"])[0]).toMatchObject({
      options: [
        {
          cssVar: "--space-page",
          name: "space-page",
          value: "56",
          resolved: "56px",
        },
      ],
    });
    expect(
      buildTokenFieldGroups(TOKENS, ["letter-spacing"], "", "em"),
    ).toMatchObject([{ options: [{ value: "-0.02" }] }]);
    expect(buildTokenFieldGroups(TOKENS, ["letter-spacing"])).toMatchObject([
      { options: [{ value: "-0.02em" }] },
    ]);
  });

  it("filters by name or value", () => {
    const byName = buildTokenFieldGroups(TOKENS, ["spacing"], "page");
    expect(byName.flatMap((g) => g.options.map((o) => o.name))).toEqual([
      "space-page",
    ]);
    const byValue = buildTokenFieldGroups(TOKENS, ["spacing"], "56");
    expect(byValue.flatMap((g) => g.options.map((o) => o.name))).toEqual([
      "space-page",
      "space-14",
    ]);
  });

  it("skips aliases that cannot be resolved", () => {
    const groups = buildTokenFieldGroups(
      [{ cssVar: "--gap", value: "var(--missing)", type: "spacing" }],
      ["spacing"],
    );
    expect(groups).toEqual([]);
  });

  it("groups by library, then type and tier, this file first", () => {
    const groups = buildTokenFieldGroups(
      [
        {
          cssVar: "--text-sm",
          value: "14px",
          type: "font-size",
          source: "starter-tokens.dtcg.json",
        },
        {
          cssVar: "--font-size-hero",
          value: "var(--text-sm)",
          type: "font-size",
          source: "brand.tokens.json",
        },
        {
          cssVar: "--font-size-1",
          value: "12px",
          type: "font-size",
          source: "Tweaks",
        },
        {
          cssVar: "--font-size-2",
          value: "13px",
          type: "font-size",
          source: "index.html",
        },
      ],
      ["font-size"],
    );
    expect(
      groups.map((group) => [
        group.library.kind,
        group.library.name,
        group.tier,
        group.options.map((o) => o.name),
      ]),
    ).toEqual([
      ["file", "", "primitive", ["font-size-1", "font-size-2"]],
      ["starter", "", "primitive", ["text-sm"]],
      ["named", "brand", "semantic", ["font-size-hero"]],
    ]);
  });
});

describe("token libraries", () => {
  it("reads tweaks, unknown and screen sources as this file and drops extensions", () => {
    expect(tokenLibrary(undefined).kind).toBe("file");
    expect(tokenLibrary("Unknown").kind).toBe("file");
    expect(tokenLibrary("Tweaks").kind).toBe("file");
    expect(tokenLibrary("index.html").kind).toBe("file");
    expect(tokenLibrary("starter-tokens.dtcg.json")).toMatchObject({
      kind: "starter",
      source: "starter-tokens.dtcg.json",
    });
    expect(tokenLibrary("brand.tokens.json")).toMatchObject({
      kind: "named",
      name: "brand",
      source: "brand.tokens.json",
    });
    expect(tokenLibrary("Pasted tokens").name).toBe("Pasted tokens");
  });

  it("lists this file first, then each source once", () => {
    expect(
      tokenLibraries([
        { cssVar: "--a", value: "1px", type: "spacing", source: "b.json" },
        { cssVar: "--b", value: "1px", type: "spacing", source: "b.json" },
      ]).map((library) => library.key),
    ).toEqual(["file", "named:b"]);
  });
});

describe("tokens from a typed value", () => {
  it("matches a token whose value equals the typed number", () => {
    const option = { cssVar: "--x", name: "x", value: "36", resolved: "36px" };
    expect(tokenOptionMatchesDraft(option, "36")).toBe(true);
    expect(tokenOptionMatchesDraft(option, "36.0")).toBe(true);
    expect(tokenOptionMatchesDraft(option, "3")).toBe(false);
    expect(tokenOptionMatchesDraft(option, "size")).toBe(false);
  });

  it("names a created token by type and value, with dots as dashes", () => {
    expect(createdTokenName("font-size", "45")).toBe("font-size-45");
    expect(createdTokenName("line-height", "1.5")).toBe("line-height-1-5");
    expect(normalizeCreatedTokenName("--Font Size 45")).toBe("font-size-45");
  });

  it("writes the created value in each kind's unit", () => {
    expect(createdTokenValue("font-size", "45")).toBe("45px");
    expect(createdTokenValue("opacity", "60", "%")).toBe("0.6");
    expect(createdTokenValue("line-height", "150", "%")).toBe("1.5");
    expect(createdTokenValue("line-height", "1.5", "")).toBe("1.5");
    expect(createdTokenValue("letter-spacing", "0.02", "em")).toBe("0.02em");
    expect(createdTokenValue("letter-spacing", "2", "px")).toBe("2px");
    expect(createdTokenValue("font-size", "(8+8)")).toBeNull();
  });
});

describe("field helpers", () => {
  it("reads the bound token from an authored var()", () => {
    expect(boundTokenVar("var(--space-page)")).toBe("--space-page");
    expect(boundTokenVar("56px")).toBeNull();
    expect(boundTokenVar(undefined)).toBeNull();
  });

  it("tells numbers and arithmetic from token names", () => {
    expect(isNumericDraft("16")).toBe(true);
    expect(isNumericDraft("-2")).toBe(true);
    expect(isNumericDraft("(8+8)*2")).toBe(true);
    expect(isNumericDraft("")).toBe(true);
    expect(isNumericDraft("space")).toBe(false);
  });

  it("drops only the field's own unit and shows degrees as °", () => {
    expect(unitlessTokenValue("640px")).toBe("640");
    expect(unitlessTokenValue("1rem")).toBe("1rem");
    expect(unitlessTokenValue("1.5em", "em")).toBe("1.5");
    expect(unitlessTokenValue("1.5em")).toBe("1.5em");
    expect(unitlessTokenValue("40%")).toBe("40%");
    expect(unitlessTokenValue("90deg")).toBe("90°");
  });

  it("resolves a missing alias through its fallback, nested or literal", () => {
    const byVar = new Map(
      [{ cssVar: "--space-base", value: "16px", type: "spacing" }].map(
        (token) => [token.cssVar, token],
      ),
    );
    expect(resolveTokenValue("var(--missing, var(--space-base))", byVar)).toBe(
      "16px",
    );
    expect(resolveTokenValue("var(--missing, 8px)", byVar)).toBe("8px");
    expect(resolveTokenValue("var(--missing)", byVar)).toBeNull();
  });
});
