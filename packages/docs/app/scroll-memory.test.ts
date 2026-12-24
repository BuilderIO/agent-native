// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from "vitest";

const place = { key: "default", pathname: "/apps/mods/", search: "" };

/** A new document in the same tab, opened the way the browser reports it. */
async function openDocument(type: "navigate" | "back_forward" | "reload") {
  vi.resetModules();
  const entry = { type, name: "", entryType: "navigation" };
  Object.defineProperty(performance, "getEntriesByType", {
    configurable: true,
    value: () => [entry],
  });
  return import("./scroll-memory");
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/apps/mods/");
});
afterEach(() => {
  Reflect.deleteProperty(performance, "getEntriesByType");
});

it.each(["back_forward", "reload"] as const)(
  "returns to the position after a picture replaced the page (%s)",
  async (type) => {
    const before = await openDocument("navigate");
    before.rememberScroll(place, 850);
    window.dispatchEvent(new Event("pagehide"));
    const after = await openDocument(type);
    expect(after.rememberedScroll(place)).toBe(850);
    expect(
      after.rememberedScroll({ ...place, search: "?app=mail" }),
    ).toBeUndefined();
  },
);

it("starts at the top when the address is opened again", async () => {
  const before = await openDocument("navigate");
  before.rememberScroll(place, 850);
  window.dispatchEvent(new Event("pagehide"));
  const after = await openDocument("navigate");
  expect(after.rememberedScroll(place)).toBeUndefined();
});

it("keeps working when the browser blocks or garbles storage", async () => {
  window.sessionStorage.setItem("agent-native-scroll", "{broken");
  const memory = await openDocument("back_forward");
  memory.rememberScroll(place, 300);
  expect(memory.rememberedScroll(place)).toBe(300);
});
