// @vitest-environment happy-dom

import { DESIGN_IMAGE_MODELS } from "@shared/image-generation";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_IMAGE_SETTINGS,
  ImageModeControls,
  settingsWithModel,
} from "./ImageModeControls";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = "";
});

function open(label: string) {
  const trigger = container.querySelector<HTMLElement>(
    `[aria-label="${label}"]`,
  );
  act(() => {
    trigger?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
    );
    trigger?.click();
  });
}

describe("ImageModeControls", () => {
  it("snaps the ratio back to 1:1 when the model cannot render it", () => {
    expect(
      settingsWithModel(
        { model: "nano-banana-2-1", aspectRatio: "16:9" },
        "openai-2-6-gif",
      ).aspectRatio,
    ).toBe("1:1");
  });

  it("disables ratios the chosen model cannot render, in labelled groups", () => {
    act(() =>
      root.render(
        <ImageModeControls
          settings={{ ...DEFAULT_IMAGE_SETTINGS, model: "openai-2-6" }}
          onChange={() => {}}
        />,
      ),
    );
    open("designEditor.imageBar.aspectRatio");
    const items = [...document.querySelectorAll('[role="menuitemradio"]')];
    expect(items.map((item) => item.textContent)).toEqual([
      "1:1",
      "3:2",
      "4:3",
      "16:9",
      "2:3",
      "3:4",
      "9:16",
    ]);
    const disabled = items
      .filter((item) => item.hasAttribute("data-disabled"))
      .map((item) => item.textContent);
    expect(disabled).toEqual(["4:3", "16:9", "3:4", "9:16"]);
    expect(document.body.textContent).toContain(
      "designEditor.imageBar.ratioGroups.landscape",
    );
  });

  it("defaults to Nano Banana 2.1", () => {
    expect(DEFAULT_IMAGE_SETTINGS.model).toBe("nano-banana-2-1");
  });

  it("lists only models as single-select radios and checks the selected one", () => {
    act(() =>
      root.render(
        <ImageModeControls
          settings={DEFAULT_IMAGE_SETTINGS}
          onChange={() => {}}
        />,
      ),
    );
    expect(container.textContent).toContain("Nano Banana 2.1");
    open("designEditor.imageBar.model");
    const items = [...document.querySelectorAll('[role="menuitemradio"]')];
    // oracle-change: the variety pack option and divider are gone; only models remain.
    expect(items.map((item) => item.textContent)).toEqual(
      DESIGN_IMAGE_MODELS.map((model) => model.label),
    );
    expect(document.querySelector('[role="separator"]')).toBeNull();
    const checked = items.filter(
      (item) => item.getAttribute("aria-checked") === "true",
    );
    expect(checked.map((item) => item.textContent)).toEqual([
      "Nano Banana 2.1",
    ]);
  });
});
