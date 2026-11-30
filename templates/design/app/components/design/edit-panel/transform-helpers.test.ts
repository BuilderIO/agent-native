import { describe, expect, it } from "vitest";

import { rotateTransformBy } from "./transform-helpers";

describe("rotateTransformBy", () => {
  it("adds a quarter turn to an authored rotate()", () => {
    expect(rotateTransformBy("translate(4px) rotate(90deg)", 90)).toBe(
      "translate(4px) rotate(180deg)",
    );
    expect(rotateTransformBy("none", 90)).toBe("rotate(90deg)");
  });

  it("does not count a computed matrix's angle twice", () => {
    const quarterTurn = "matrix(0, 1, -1, 0, 0, 0)";
    expect(rotateTransformBy(quarterTurn, 90)).toBe(
      `${quarterTurn} rotate(90deg)`,
    );
  });
});
