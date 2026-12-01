import { describe, expect, it } from "vitest";

import {
  parseInteractLocation,
  routeWithState,
  screenIdAtRoute,
  splitRouteState,
} from "./interact-location.js";

describe("interact location", () => {
  it("carries the state in the route and splits it back out", () => {
    const routePath = routeWithState({ route: "/cart?tab=2", state: "empty" });
    expect(routePath).toBe("/cart?tab=2&an-state=empty");
    expect(splitRouteState(routePath)).toEqual({
      route: "/cart?tab=2",
      state: "empty",
    });
  });

  it("restores only a saved location for this design and a same-origin route", () => {
    const saved = { designId: "d1", screenId: "s1", route: "/cart" };
    expect(parseInteractLocation(saved, "d1")).toEqual(saved);
    expect(parseInteractLocation(saved, "d2")).toBeNull();
    expect(
      parseInteractLocation({ ...saved, route: "//evil.example/x" }, "d1"),
    ).toBeNull();
  });

  it("finds the frame that shows the page Interact ended on", () => {
    const screens = [
      { id: "home", url: "https://app.example/" },
      { id: "cart", url: "https://app.example/cart?tab=2" },
    ];
    expect(screenIdAtRoute(screens, "/cart?tab=2&an-state=empty")).toBe("cart");
    expect(screenIdAtRoute(screens, "/pricing")).toBeUndefined();
  });
});
