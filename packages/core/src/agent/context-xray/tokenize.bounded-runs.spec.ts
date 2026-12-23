import { countTokens } from "@anthropic-ai/tokenizer";
import { describe, expect, it } from "vitest";

import { countInBoundedRuns, countTextTokens } from "./tokenize.js";

function pieces(text: string): string[] {
  const seen: string[] = [];
  countInBoundedRuns(text, (piece) => {
    seen.push(piece);
    return 1;
  });
  return seen;
}

describe("countInBoundedRuns", () => {
  it("encodes text without a long run in one piece", () => {
    const text = `short words ${"y".repeat(1024)} end`;

    expect(pieces(text)).toEqual([text]);
  });

  it("slices a run over 1024 characters and keeps the text around it whole", () => {
    const text = `lead ${"x".repeat(2050)} tail`;

    expect(pieces(text)).toEqual([
      "lead ",
      "x".repeat(1024),
      "x".repeat(1024),
      "x".repeat(2),
      " tail",
    ]);
  });

  it("sums what encode returns for every piece", () => {
    const text = `a ${"x".repeat(1025)} b ${"z".repeat(3000)}`;

    expect(countInBoundedRuns(text, (piece) => piece.length)).toBe(text.length);
  });

  it("never splits a surrogate pair across slices", () => {
    const text = `${"a".repeat(1023)}${"😀".repeat(10)}`;

    expect(pieces(text)).toEqual(["", "a".repeat(1023), "😀".repeat(10), ""]);
  });

  it.each([
    ["U+10000", "\uD800\uDC00"],
    ["U+10FC00", "\uDBFF\uDC00"],
  ])("keeps %s whole when a slice would end inside it", (_name, pair) => {
    const text = `${"a".repeat(1023)}${pair}${"a".repeat(10)}`;

    expect(pieces(text)).toEqual([
      "",
      "a".repeat(1023),
      `${pair}${"a".repeat(10)}`,
      "",
    ]);
  });

  it("ends a slice after a whole pair without moving the cut", () => {
    const text = `${"a".repeat(1022)}😀${"a".repeat(10)}`;

    expect(pieces(text)).toEqual([
      "",
      `${"a".repeat(1022)}😀`,
      "a".repeat(10),
      "",
    ]);
  });

  it("takes a run's last slice whole even when it ends in a high surrogate", () => {
    const run = `${"a".repeat(2047)}\uD800`;

    expect(pieces(run)).toEqual(["", "a".repeat(1024), run.slice(1024), ""]);
  });

  it("counts a long whitespace-free tool result within a token per slice of exact", async () => {
    const text = `result: ${"x".repeat(8_000)}`;
    const exact = countTokens(text);
    const { tokens, method } = await countTextTokens(text);

    expect(method).toBe("exact");
    expect(Math.abs(tokens - exact)).toBeLessThanOrEqual(
      Math.ceil(8_000 / 1024) + 1,
    );
  });

  it("counts text without a long run exactly", async () => {
    const text = `${"word ".repeat(400)}${"x".repeat(1024)}`;

    expect(await countTextTokens(text)).toEqual({
      tokens: countTokens(text),
      method: "exact",
    });
  });
});
