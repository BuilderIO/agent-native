// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import {
  computeInteractBottomInset,
  computeInteractZoomToFit,
  DEFAULT_INTERACT_DEVICE_PRESET,
  DEFAULT_INTERACT_FORMAT,
  findInteractDock,
  findSelectableInteractDevicePreset,
  INTERACT_CUSTOM_DEVICE_NAME,
  mutationsTouchInteractDock,
  resolveInteractDeviceForScreen,
  resolveInteractFixedSize,
  resolveInteractPreviewSize,
  SELECTABLE_INTERACT_DEVICE_PRESETS,
} from "./responsive-interact";

// oracle-change: removed DesignCanvas and DesignEditor source greps; the Interact device-choice cases remain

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

describe("Interact dock lookup", () => {
  it("finds a mounted dock and treats absent or detached as none", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    expect(findInteractDock(root)).toBeNull();
    const dock = document.createElement("div");
    dock.setAttribute("data-design-bottom-toolbar-dock", "");
    root.appendChild(dock);
    expect(findInteractDock(root)).toBe(dock);
    root.remove();
    expect(findInteractDock(root)).toBeNull();
  });

  it("reacts only to mutations that add or remove the dock", () => {
    const dock = document.createElement("div");
    dock.setAttribute("data-design-bottom-toolbar-dock", "");
    const wrapper = document.createElement("div");
    wrapper.appendChild(dock);
    const other = document.createElement("span");
    const none: Node[] = [];
    expect(
      mutationsTouchInteractDock([{ addedNodes: [other], removedNodes: none }]),
    ).toBe(false);
    expect(
      mutationsTouchInteractDock([{ addedNodes: [dock], removedNodes: none }]),
    ).toBe(true);
    expect(
      mutationsTouchInteractDock([
        { addedNodes: none, removedNodes: [wrapper] },
      ]),
    ).toBe(true);
  });
});

describe("computeInteractZoomToFit", () => {
  it("keeps 100% when the device already fits the available space", () => {
    expect(
      computeInteractZoomToFit({
        availableWidth: 1200,
        availableHeight: 1200,
        deviceWidth: 402,
        deviceHeight: 874,
      }),
    ).toBe(100);
  });

  it("steps down to the nearest 5 when width is the constraint", () => {
    expect(
      computeInteractZoomToFit({
        availableWidth: 500,
        availableHeight: 400,
        deviceWidth: 402,
        deviceHeight: 874,
      }),
    ).toBe(45);
  });

  it("uses the smaller of width/height scale", () => {
    expect(
      computeInteractZoomToFit({
        availableWidth: 200,
        availableHeight: 900,
        deviceWidth: 402,
        deviceHeight: 874,
      }),
    ).toBe(45);
  });

  it("clamps to minZoom instead of going below it", () => {
    expect(
      computeInteractZoomToFit({
        availableWidth: 50,
        availableHeight: 50,
        deviceWidth: 1440,
        deviceHeight: 900,
        minZoom: 10,
      }),
    ).toBe(10);
  });

  it("falls back to 100 for a degenerate device size", () => {
    expect(
      computeInteractZoomToFit({
        availableWidth: 500,
        availableHeight: 500,
        deviceWidth: 0,
        deviceHeight: 874,
      }),
    ).toBe(100);
  });
});

describe("responsive Interact defaults", () => {
  it("falls back to desktop and otherwise adopts the screen viewport", () => {
    expect(DEFAULT_INTERACT_DEVICE_PRESET.category).toBe("desktop");
    expect(resolveInteractDeviceForScreen()).toMatchObject({
      category: "desktop",
      width: 1440,
      height: 900,
    });
    expect(
      resolveInteractDeviceForScreen({ width: 1280, height: 720 }),
    ).toEqual({
      name: "Custom",
      category: "custom",
      width: 1280,
      height: 720,
    });
  });
});

// oracle-change(templates/design/app/components/design/EditPanel.export-preview-reason.test.ts): an enum-to-key table asserted against itself
// oracle-change(templates/design/app/components/design/EditPanel.header-divider.test.tsx): asserted only DOM sibling adjacency
// oracle-change(templates/design/app/components/design/editor/InteractControls.copy.test.ts): catalog strings are owned by guard:i18n-catalogs
// oracle-change(templates/design/app/components/design/inspector/DesignColorPicker.upload-meta.test.tsx): asserted pass-through against a stand-in; ImageFillControls.upload-metadata owns the contract
// oracle-change: removed the zoom label test with its formatInteractZoom export, which no production code called
describe("Interact device choices", () => {
  it("offers every preset except the Custom display state", () => {
    expect(
      SELECTABLE_INTERACT_DEVICE_PRESETS.map((preset) => preset.name),
    ).not.toContain(INTERACT_CUSTOM_DEVICE_NAME);
    expect(
      SELECTABLE_INTERACT_DEVICE_PRESETS.every(
        (preset) => preset.category !== "custom",
      ),
    ).toBe(true);
    expect(SELECTABLE_INTERACT_DEVICE_PRESETS.length).toBeGreaterThan(0);
  });

  it("resolves a selectable preset by exact name only", () => {
    expect(findSelectableInteractDevicePreset("iPhone 17")).toMatchObject({
      width: 402,
      height: 874,
    });
    expect(findSelectableInteractDevicePreset("Custom")).toBeUndefined();
    expect(findSelectableInteractDevicePreset("iphone 17")).toBeUndefined();
    expect(findSelectableInteractDevicePreset(undefined)).toBeUndefined();
    expect(findSelectableInteractDevicePreset(402)).toBeUndefined();
  });

  it("names a screen whose size matches a preset by that preset, and any other size Custom", () => {
    expect(
      resolveInteractDeviceForScreen({ width: 402, height: 874 }).name,
    ).toBe("iPhone 17");
    expect(
      resolveInteractDeviceForScreen({ width: 403, height: 874 }),
    ).toMatchObject({ name: INTERACT_CUSTOM_DEVICE_NAME, width: 403 });
  });
});

describe("Interact format", () => {
  const available = { width: 1104, height: 848 };

  it("defaults to Fixed, the device's exact size, as Interact did before Format", () => {
    expect(DEFAULT_INTERACT_FORMAT).toBe("fixed");
    expect(
      resolveInteractPreviewSize({
        format: "fixed",
        category: "phone",
        device: { width: 402, height: 874 },
        available,
      }),
    ).toEqual({ width: 402, height: 874 });
  });

  it("fills the space in Responsive Desktop and for a Custom screen", () => {
    for (const category of ["desktop", "custom"] as const) {
      expect(
        resolveInteractPreviewSize({
          format: "responsive",
          category,
          device: { width: 1440, height: 900 },
          available,
        }),
      ).toEqual(available);
    }
  });

  it("keeps the device's width in Responsive Tablet and Mobile, never wider than the space, and fills the height", () => {
    expect(
      resolveInteractPreviewSize({
        format: "responsive",
        category: "phone",
        device: { width: 402, height: 874 },
        available,
      }),
    ).toEqual({ width: 402, height: 848 });
    expect(
      resolveInteractPreviewSize({
        format: "responsive",
        category: "tablet",
        device: { width: 1194, height: 834 },
        available,
      }),
    ).toEqual({ width: 1104, height: 848 });
  });

  it("uses the device size in Responsive until the space is measured", () => {
    expect(
      resolveInteractPreviewSize({
        format: "responsive",
        category: "desktop",
        device: { width: 1440, height: 900 },
        available: null,
      }),
    ).toEqual({ width: 1440, height: 900 });
  });

  it("applies a typed W or H, keeping the other side, and names the preset it lands on", () => {
    expect(
      resolveInteractFixedSize({ width: 402, height: 874 }, { width: 1000 }),
    ).toEqual({
      name: INTERACT_CUSTOM_DEVICE_NAME,
      category: "custom",
      width: 1000,
      height: 874,
    });
    expect(
      resolveInteractFixedSize({ width: 440, height: 874 }, { height: 956 }),
    ).toMatchObject({ name: "iPhone 17 Pro Max", width: 440, height: 956 });
  });

  it("clamps typed sizes to 240-3840 wide and 240-4000 tall, rounding to whole pixels", () => {
    expect(
      resolveInteractFixedSize({ width: 402, height: 874 }, { width: 10 }),
    ).toMatchObject({ width: 240, height: 874 });
    expect(
      resolveInteractFixedSize({ width: 402, height: 874 }, { width: 9000 }),
    ).toMatchObject({ width: 3840 });
    expect(
      resolveInteractFixedSize({ width: 402, height: 874 }, { height: 9000 }),
    ).toMatchObject({ height: 4000 });
    expect(
      resolveInteractFixedSize({ width: 402, height: 874 }, { height: 700.6 }),
    ).toMatchObject({ height: 701 });
  });
});
