import { expect, it } from "vitest";

import { parseNativeManifest } from "./native-capabilities.js";
import { nativeCapabilities } from "./native-capabilities.js";
import { appConfigSchema, nativeManifestSchema } from "./schema.js";

it("accepts an optional native manifest and rejects unknown capabilities and invalid routes", () => {
  expect(appConfigSchema.parse({}).native).toBeUndefined();
  expect(
    nativeManifestSchema.safeParse({
      uses: ["capture.screen@1"],
      surfaces: [{ id: "panel", route: "/panel", kind: "window" }],
    }).success,
  ).toBe(true);
  expect(
    nativeManifestSchema.safeParse({ uses: ["capture.screen@2"] }).success,
  ).toBe(false);
  expect(
    nativeManifestSchema.safeParse({
      uses: [],
      menubar: { id: "menu", icon: "icon", popover: "panel", size: [100, 100] },
    }).success,
  ).toBe(false);
});

it("keeps desktop-only grants and reserved extensions out of portable app config", () => {
  const shared = nativeManifestSchema.parse({
    uses: [...nativeCapabilities],
    hotkeys: [{ id: "new", default: "Alt+N", action: "new" }],
  });
  expect(parseNativeManifest(shared)).toEqual(shared);
  const host = {
    uses: [
      "chrome.pair",
      "computer.observe@1",
      "computer.control@1",
      "audio.input@1",
      "clips.record@1",
    ],
    chrome: [{ id: "toolbar", version: "1" }],
  };
  expect(parseNativeManifest(host)).toEqual(host);
  expect(nativeManifestSchema.safeParse(host).success).toBe(false);
  expect(() => parseNativeManifest({ uses: ["unknown@1"] })).toThrow();
});
