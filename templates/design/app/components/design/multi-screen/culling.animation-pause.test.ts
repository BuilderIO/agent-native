import { describe, expect, it } from "vitest";

import { resolveAnimationPausedScreenIds } from "./culling";

const screens = [
  { id: "a", tier: "visible" as const },
  { id: "b", tier: "visible" as const },
  { id: "c", tier: "culled" as const },
];

describe("resolveAnimationPausedScreenIds", () => {
  it("pauses culled screens, and every screen in the overview below 25%", () => {
    expect([...resolveAnimationPausedScreenIds(screens, 100)]).toEqual(["c"]);
    expect([...resolveAnimationPausedScreenIds(screens, 25)]).toEqual(["c"]);
    expect(resolveAnimationPausedScreenIds(screens, 24).size).toBe(3);
  });

  it("exempts only the focused screen", () => {
    expect(
      [...resolveAnimationPausedScreenIds(screens, 10, "a")].sort(),
    ).toEqual(["b", "c"]);
    expect([...resolveAnimationPausedScreenIds(screens, 100, "c")]).toEqual([]);
  });
});
