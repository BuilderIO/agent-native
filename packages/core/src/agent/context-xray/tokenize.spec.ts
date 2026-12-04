import { readFileSync } from "node:fs";

import { countTokens } from "@anthropic-ai/tokenizer";
import { describe, expect, it } from "vitest";

import { countInBoundedRuns, countTextTokens } from "./tokenize.js";

describe("context tokenization", () => {
  it("keeps the optional server tokenizer outside browser bundles", () => {
    const source = readFileSync(
      new URL("./tokenize.ts", import.meta.url),
      "utf8",
    );

    expect(source).toContain("import(/* @vite-ignore */ TOKENIZER_MODULE_ID)");
  });

  it("counts exactly what the package counts while reusing one encoder", async () => {
    for (const text of [
      "",
      "hello world",
      "ﬁ ligature Ａ fullwidth",
      "<|endoftext|> special",
      "<div style='color:#647968'>Make more plants</div>".repeat(40),
    ]) {
      expect(await countTextTokens(text)).toEqual({
        tokens: Math.max(1, countTokens(text)),
        method: "exact",
      });
    }
  });

  it("never hands the quadratic BPE step a whitespace-free run over 1024 characters", () => {
    const pieces: string[] = [];
    const text = `lead ${"x".repeat(70_000)} mid ${"😀".repeat(3_000)} tail`;

    const tokens = countInBoundedRuns(text, (piece) => {
      pieces.push(piece);
      return piece.length;
    });

    expect(pieces.join("")).toBe(text);
    expect(tokens).toBe(text.length);
    for (const piece of pieces) {
      expect(
        piece.match(/\S+/g)?.every((run) => run.length <= 1024) ?? true,
      ).toBe(true);
      expect(piece).not.toMatch(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/);
    }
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
});
