import {
  type GradientPaneStop as GradientStopValue,
  nearestStopId,
  parseStopPositionDraft,
} from "@agent-native/toolkit/ui/base-ui/gradient-pane";
import { describe, expect, it } from "vitest";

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
