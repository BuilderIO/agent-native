import { describe, expect, it } from "vitest";

import { parseRawModule, textInSource } from "./data-bound-text";

const source = [
  "export function Hero({ user }) {",
  "  return (",
  "    <h1>",
  '      Start your{" "}',
  "      free trial &amp; more",
  "    </h1>",
  "  );",
  "}",
  ...Array.from({ length: 60 }, () => "// filler"),
  'const far = "Far away";',
].join("\n");

describe("textInSource", () => {
  it("finds literal text near the element, across lines and entities", () => {
    expect(textInSource(source, 3, "Start your free trial & more")).toBe(true);
  });

  it("does not find text that came from data or sits far from the element", () => {
    expect(textInSource(source, 3, "Ada Lovelace")).toBe(false);
    expect(textInSource(source, 3, "Far away")).toBe(false);
  });
});

describe("parseRawModule", () => {
  it("reads a ?raw module and rejects anything else", () => {
    expect(parseRawModule('export default "a\\nb"')).toBe("a\nb");
    expect(parseRawModule("<!doctype html>")).toBeNull();
  });
});
