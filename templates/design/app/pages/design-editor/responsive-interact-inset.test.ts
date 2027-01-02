import { describe, expect, it } from "vitest";

import { computeInteractBottomInset } from "./responsive-interact";

describe("computeInteractBottomInset", () => {
  it("is the part of the container the dock overlaps", () => {
    expect(computeInteractBottomInset(913, 843)).toBe(70);
  });

  it("is 0 without a dock or when the dock is below the container", () => {
    expect(computeInteractBottomInset(913, null)).toBe(0);
    expect(computeInteractBottomInset(600, 843)).toBe(0);
  });

  it("never exceeds the container height", () => {
    expect(computeInteractBottomInset(913, 0, 500)).toBe(500);
  });
});
