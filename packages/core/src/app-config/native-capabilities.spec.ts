import { expect, it } from "vitest";

import {
  nativeCapabilities,
  parseNativeManifest,
} from "./native-capabilities.js";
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

const menu = { id: "menu", icon: "status", popover: "/menu", size: [1, 200] };
const hotkey = { id: "toggle", default: "Alt+T", action: "toggle" };
const surface = {
  id: "panel",
  route: "/panel",
  kind: "overlay",
  clickThrough: false,
  excludeFromCapture: true,
};
const extension = { id: "example", version: "1" };

it("preserves valid host declarations in an independent copy", () => {
  const manifest = {
    uses: ["menubar@1", "surfaces@1", "background@1"],
    menubar: menu,
    hotkeys: [hotkey],
    surfaces: [surface, { id: "main", route: "/", kind: "window" }],
    background: { keepAlive: false, launchAtLogin: "ask" },
    extensions: [extension],
    chrome: [extension],
    mobile: [extension],
  };
  const result = parseNativeManifest(manifest);
  expect(result).toEqual(manifest);
  expect(result.menubar?.size).not.toBe(menu.size);
  expect(
    parseNativeManifest({ uses: [], background: { launchAtLogin: true } }),
  ).toEqual({ uses: [], background: { launchAtLogin: true } });
});

it("rejects invalid declarations at the field that owns them", () => {
  for (const input of [
    null,
    [],
    {},
    { uses: "hotkeys@1" },
    { uses: ["hotkeys@1", 5] },
    { uses: [], other: true },
  ])
    expect(() => parseNativeManifest(input)).toThrow("Invalid native manifest");

  for (const change of [
    { id: "" },
    { icon: 4 },
    { popover: "relative" },
    { size: [20] },
    { size: [0, 20] },
    { size: [1, Infinity] },
    { size: [10, "20"] },
    { unknown: true },
  ])
    expect(() =>
      parseNativeManifest({ uses: [], menubar: { ...menu, ...change } }),
    ).toThrow("Invalid native menubar");

  for (const change of [
    { id: "" },
    { default: null },
    { action: false },
    { extra: true },
  ])
    expect(() =>
      parseNativeManifest({
        uses: [],
        hotkeys: [hotkey, { ...hotkey, ...change }],
      }),
    ).toThrow("Invalid native hotkeys");

  for (const change of [
    { id: 0 },
    { route: "relative" },
    { kind: "popup" },
    { excludeFromCapture: 1 },
    { clickThrough: null },
    { extra: true },
  ])
    expect(() =>
      parseNativeManifest({
        uses: [],
        surfaces: [surface, { ...surface, ...change }],
      }),
    ).toThrow("Invalid native surfaces");

  for (const background of [
    { launchAtLogin: "yes" },
    { keepAlive: 1 },
    { extra: true },
    [],
  ])
    expect(() => parseNativeManifest({ uses: [], background })).toThrow(
      "Invalid native background",
    );

  for (const key of ["extensions", "chrome", "mobile"]) {
    for (const value of [
      extension,
      [extension, { id: "", version: "1" }],
      [{ id: "example", version: 1 }],
      [{ ...extension, extra: true }],
    ]) {
      expect(() => parseNativeManifest({ uses: [], [key]: value })).toThrow(
        "Invalid native " + key,
      );
    }
  }
});
