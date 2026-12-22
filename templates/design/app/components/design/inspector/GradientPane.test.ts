// oracle-change(templates/design/app/components/design/inspector/GradientEditor.test.ts): renamed to GradientPane.test.ts with its assertions kept and the authored-geometry cases ported

import {
  type GradientPaneStop as GradientStopValue,
  nearestStopId,
  parseStopPositionDraft,
} from "@agent-native/toolkit/ui/base-ui/gradient-pane";
import { describe, expect, it } from "vitest";

import { gradientToCss, parseGradientCss } from "./gradient-css";

describe("parseStopPositionDraft", () => {
  it("parses ordinary numeric drafts and clamps to 0-100", () => {
    expect(parseStopPositionDraft("50")).toBe(50);
    expect(parseStopPositionDraft("150")).toBe(100);
    expect(parseStopPositionDraft("-10")).toBe(0);
  });

  it("returns null (revert) for an emptied draft", () => {
    expect(parseStopPositionDraft("")).toBeNull();
    expect(parseStopPositionDraft("   ")).toBeNull();
  });

  it("returns null for non-numeric drafts", () => {
    expect(parseStopPositionDraft("abc")).toBeNull();
  });

  it("returns 0 only when the draft explicitly says 0", () => {
    expect(parseStopPositionDraft("0")).toBe(0);
  });
});

describe("nearestStopId", () => {
  const stops: GradientStopValue[] = [
    { id: "left", color: "#000", position: 0 },
    { id: "mid", color: "#888", position: 50 },
    { id: "right", color: "#fff", position: 100 },
  ];

  it("selects the nearest remaining stop to the removed position, not the leftmost", () => {
    const remaining = stops.filter((s) => s.id !== "right");
    expect(nearestStopId(remaining, 100)).toBe("mid");
  });

  it("selects the nearest stop when deleting a middle stop between two others", () => {
    const remaining = stops.filter((s) => s.id !== "mid");
    expect(nearestStopId(remaining, 50)).toBe("left");
  });

  it("picks whichever neighbor is closer when distances differ", () => {
    const custom: GradientStopValue[] = [
      { id: "a", color: "#000", position: 10 },
      { id: "b", color: "#fff", position: 90 },
    ];
    expect(nearestStopId(custom, 80)).toBe("b");
  });

  it("returns null when no stops remain", () => {
    expect(nearestStopId([], 50)).toBeNull();
  });

  it("falls back to the leftmost stop when no removed position is known", () => {
    const remaining = stops.filter((s) => s.id !== "mid");
    expect(nearestStopId(remaining, undefined)).toBe("left");
  });
});

describe("authored gradient geometry", () => {
  const rewritten = (css: string) => {
    const gradient = parseGradientCss(css);
    if (!gradient) throw new Error(`unparsed gradient: ${css}`);
    return gradientToCss(gradient);
  };
  const stops = "#ff0000 0%, #0000ff 100%";

  it("keeps a side or corner direction when a stop is rewritten", () => {
    expect(rewritten(`linear-gradient(to right, ${stops})`)).toBe(
      `linear-gradient(90deg, ${stops})`,
    );
    expect(rewritten(`linear-gradient(to left in oklab, ${stops})`)).toBe(
      `linear-gradient(270deg in oklab, ${stops})`,
    );
    expect(rewritten(`linear-gradient(to right bottom, ${stops})`)).toBe(
      `linear-gradient(to bottom right, ${stops})`,
    );
  });

  it("replaces a corner direction once the angle changes", () => {
    const gradient = parseGradientCss(
      `linear-gradient(to top right, ${stops})`,
    );
    if (!gradient) throw new Error("unparsed gradient");
    expect(gradient.angle).toBe(45);
    expect(gradientToCss({ ...gradient, angle: 135 })).toBe(
      `linear-gradient(135deg, ${stops})`,
    );
  });

  it("keeps radial shapes and radial or conic positions", () => {
    for (const css of [
      `radial-gradient(circle at 20% 30%, ${stops})`,
      `radial-gradient(farthest-side, ${stops})`,
      `radial-gradient(${stops})`,
      `radial-gradient(closest-corner at 50% 50%, ${stops})`,
      `conic-gradient(from 45deg at 25% 25%, ${stops})`,
    ]) {
      expect(rewritten(css)).toBe(css);
    }
    expect(rewritten(`conic-gradient(at 25% 25%, ${stops})`)).toBe(
      `conic-gradient(from 0deg at 25% 25%, ${stops})`,
    );
  });

  it("drops the authored geometry when the gradient type changes", () => {
    const gradient = parseGradientCss(
      `radial-gradient(circle at 20% 30%, ${stops})`,
    );
    if (!gradient) throw new Error("unparsed gradient");
    expect(gradientToCss({ ...gradient, kind: "diamond" })).toBe(
      `radial-gradient(ellipse closest-side at center, ${stops})`,
    );
  });
});
