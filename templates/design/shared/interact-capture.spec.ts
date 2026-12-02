import { describe, expect, it } from "vitest";

import { parseInteractCaptureApp } from "./interact-capture";

const anchor = { file: "src/Button.tsx", line: 4, column: 2 };
const app = (element: Record<string, unknown>) =>
  parseInteractCaptureApp({
    location: { route: "/", width: 800 },
    elements: { b: { anchor, ...element } },
  });

describe("parseInteractCaptureApp", () => {
  it("keeps a part's variant and the token names its styles read", () => {
    expect(
      app({ variant: "soft", tokens: { color: "--brand-11" } })?.elements.b,
    ).toEqual({
      anchor,
      variant: "soft",
      tokens: { color: "--brand-11" },
    });
  });

  it("drops a token that is not a custom property name, and an empty variant", () => {
    expect(
      app({ variant: "", tokens: { color: "red", fill: "url(#x)" } })?.elements
        .b,
    ).toEqual({ anchor });
  });

  it("keeps only a text mark for data-bound values", () => {
    expect(app({ dataBound: ["text", "x"] })?.elements.b?.dataBound).toEqual([
      "text",
    ]);
    expect(
      app({ dataBound: ["color"] })?.elements.b?.dataBound,
    ).toBeUndefined();
  });
});
