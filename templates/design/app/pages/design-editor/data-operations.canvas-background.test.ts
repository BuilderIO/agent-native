import { describe, expect, it } from "vitest";

import {
  DEFAULT_CANVAS_BACKGROUND,
  getDesignCanvasBackground,
  sanitizeCanvasBackground,
} from "./data-operations";

describe("getDesignCanvasBackground", () => {
  it("reads a persisted hex colour", () => {
    expect(getDesignCanvasBackground({ canvasBackground: "#E8E0D0" })).toBe(
      "#E8E0D0",
    );
  });

  it("accepts rgb/rgba and named colours", () => {
    expect(
      getDesignCanvasBackground({ canvasBackground: "rgba(0, 0, 0, 0.5)" }),
    ).toBe("rgba(0, 0, 0, 0.5)");
    expect(getDesignCanvasBackground({ canvasBackground: "red" })).toBe("red");
  });

  it("accepts wide-gamut colours as written", () => {
    expect(
      getDesignCanvasBackground({ canvasBackground: "oklch(70% 0.3 150)" }),
    ).toBe("oklch(70% 0.3 150)");
    expect(
      getDesignCanvasBackground({
        canvasBackground: "color(display-p3 0.1 0.2 0.3)",
      }),
    ).toBe("color(display-p3 0.1 0.2 0.3)");
    expect(
      getDesignCanvasBackground({ canvasBackground: "oklch(70% 0.3)" }),
    ).toBeNull();
  });

  it("returns null when unset", () => {
    expect(getDesignCanvasBackground({})).toBeNull();
    expect(getDesignCanvasBackground(null)).toBeNull();
    expect(getDesignCanvasBackground(undefined)).toBeNull();
    expect(getDesignCanvasBackground({ canvasBackground: "  " })).toBeNull();
  });

  it("rejects a non-colour string rather than trusting it", () => {
    expect(
      getDesignCanvasBackground({ canvasBackground: "red; position: fixed" }),
    ).toBeNull();
    expect(
      getDesignCanvasBackground({
        canvasBackground: "url(javascript:alert(1))",
      }),
    ).toBeNull();
    expect(
      getDesignCanvasBackground({ canvasBackground: "}</style><script>" }),
    ).toBeNull();
  });

  it("rejects non-string values", () => {
    expect(getDesignCanvasBackground({ canvasBackground: 123 })).toBeNull();
    expect(
      getDesignCanvasBackground({ canvasBackground: { hex: "#fff" } }),
    ).toBeNull();
  });
});

describe("sanitizeCanvasBackground", () => {
  it("accepts a colour a drag preview would produce", () => {
    expect(sanitizeCanvasBackground("#1a2b3c")).toBe("#1a2b3c");
    expect(sanitizeCanvasBackground("  #fff  ")).toBe("#fff");
  });

  it("rejects the same injection shapes as the persisted reader", () => {
    expect(sanitizeCanvasBackground("red; position: fixed")).toBeNull();
    expect(sanitizeCanvasBackground("")).toBeNull();
    expect(sanitizeCanvasBackground(null)).toBeNull();
    expect(sanitizeCanvasBackground(42)).toBeNull();
  });
});

describe("DEFAULT_CANVAS_BACKGROUND", () => {
  it("is a valid #EEEEEE colour, applied to designs with no persisted value", () => {
    expect(DEFAULT_CANVAS_BACKGROUND).toBe("#EEEEEE");
    expect(sanitizeCanvasBackground(DEFAULT_CANVAS_BACKGROUND)).toBe("#EEEEEE");
    expect(getDesignCanvasBackground({})).toBeNull();
    expect(getDesignCanvasBackground({ canvasBackground: "#FFFFFF" })).toBe(
      "#FFFFFF",
    );
  });
});
