import { expect, it } from "vitest";

import { display, letterGrade } from "./store-grade";

it("judges a letter before rounding, and never shows a number above it", () => {
  for (const [value, letter, shown] of [
    [89.99, "B", "89.9"],
    [89.94, "B", "89.9"],
    [74.96, "C", "74.9"],
    [49.95, "D", "49.9"],
    [90, "A", "90"],
    [74.99999999999999, "B", "75"],
    [50.04, "C", "50"],
    [88.86, "B", "88.9"],
  ] as const) {
    expect(letterGrade(value)).toBe(letter);
    expect(display(value)).toBe(shown);
  }
});
