import { describe, expect, it } from "vitest";

import {
  frameRoute,
  parseInteractLocation,
  routeWithState,
  screenIdAtLocation,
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

  it("restores only a same-origin route saved for this design", () => {
    const saved = { designId: "d1", screenId: "s1", route: "/cart" };
    expect(parseInteractLocation(saved, "d1")).toEqual(saved);
    expect(parseInteractLocation(saved, "d2")).toBeNull();
    for (const route of [
      "//evil.example/x",
      "/\\evil.example",
      "https://x.io",
    ]) {
      expect(parseInteractLocation({ ...saved, route }, "d1")).toBeNull();
    }
  });

  it("matches a frame on both the page and the state", () => {
    const frames = [
      { id: "cart", route: "/cart" },
      { id: "cart-empty", route: "/cart", state: "empty" },
    ];
    expect(screenIdAtLocation(frames, "/cart?an-state=empty")).toBe(
      "cart-empty",
    );
    expect(screenIdAtLocation(frames, "/cart")).toBe("cart");
    expect(screenIdAtLocation(frames, "/pricing")).toBeUndefined();
  });

  it("takes a captured frame's page and state, else its own url", () => {
    const captured = { appCapture: { location: { route: "/a", state: "x" } } };
    expect(frameRoute({ url: "https://app.example/b" }, captured)).toEqual({
      route: "/a",
      state: "x",
    });
    expect(frameRoute({ url: "https://app.example/b?q=1" }, {})).toEqual({
      route: "/b?q=1",
    });
    expect(frameRoute({}, {})).toBeNull();
  });
});
