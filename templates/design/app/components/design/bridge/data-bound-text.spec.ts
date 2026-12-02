import { describe, expect, it } from "vitest";

import { textInSource } from "./data-bound-text";

describe("textInSource", () => {
  it("finds text written in the file, even across lines or escaped", () => {
    expect(
      textInSource(
        'children: "Start your\n  free trial"',
        "Start your free trial",
      ),
    ).toBe(true);
    expect(textInSource('children: "Say \\"hi\\""', 'Say "hi"')).toBe(true);
  });

  it("does not find text that came from data", () => {
    expect(textInSource("children: user.name", "Ada Lovelace")).toBe(false);
  });
});
