import { isColorTokenValue } from "@agent-native/core/brand-kit";
import { describe, expect, it } from "vitest";

import { parseDtcgFiles } from "../server/lib/dtcg-tokens";
import {
  bundledStarterTokens,
  parseStarterTokens,
  STARTER_TOKENS_FILENAME,
  StarterTokensError,
} from "./starter-tokens";

describe("starter tokens", () => {
  const { document, names } = bundledStarterTokens();
  const parsed = parseDtcgFiles([
    { filename: STARTER_TOKENS_FILENAME, content: JSON.stringify(document) },
  ]).tokens;

  it("names every token once", () => {
    expect(new Set(names).size).toBe(names.length);
    expect(parsed.map((token) => token.cssVar)).toHaveLength(names.length);
  });

  it("covers each group the token model can represent", () => {
    const count = (type: string) =>
      parsed.filter((token) => token.type === type).length;
    expect(count("color")).toBe(22);
    expect(count("radius")).toBe(8);
    expect(count("container")).toBe(13);
    expect(count("breakpoint")).toBe(5);
    expect(count("font-family")).toBe(3);
    expect(count("font-weight")).toBe(9);
    expect(count("font-size")).toBe(13);
    expect(count("line-height")).toBe(4);
    expect(count("letter-spacing")).toBe(6);
  });

  it("uses valid colors and kebab-case names", () => {
    for (const token of parsed.filter((entry) => entry.type === "color")) {
      expect(isColorTokenValue(token.value)).toBe(true);
    }
    expect(names).toContain("color-gray-50");
    expect(names).toContain("color-blue-950");
    expect(names).toContain("text-2xl");
    expect(names).toContain("font-weight-thin");
  });

  it("rejects a malformed file instead of falling back to nothing", () => {
    expect(() => parseStarterTokens({})).toThrow(StarterTokensError);
    expect(() =>
      parseStarterTokens({ color: { gray: { $value: 3 } } }),
    ).toThrow(StarterTokensError);
    expect(() =>
      parseStarterTokens({ color: { $type: "color", a: 1 } }),
    ).toThrow(StarterTokensError);
    expect(() => parseStarterTokens("nope")).toThrow(StarterTokensError);
  });
});
