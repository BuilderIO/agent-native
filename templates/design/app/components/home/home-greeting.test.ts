import { describe, expect, it } from "vitest";

import { homeGreetingName } from "./home-greeting";

describe("homeGreetingName", () => {
  it("greets by the first word of the name", () => {
    expect(homeGreetingName("Shawn Smith")).toBe("Shawn");
    expect(homeGreetingName("  Ada  ")).toBe("Ada");
  });

  it("returns null when there is no name worth greeting", () => {
    expect(homeGreetingName(undefined)).toBeNull();
    expect(homeGreetingName("   ")).toBeNull();
    expect(homeGreetingName("dev@local.test")).toBeNull();
  });
});
