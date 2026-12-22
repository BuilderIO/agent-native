// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import { FRAME_SIZE_PRESET_CATEGORIES } from "../inspector";
import { FrameSizeMenu } from "./frame-size-menu";

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("expected a value");
  return value;
}

let root: Root | null = null;
let container: HTMLElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
});

function press(element: Element) {
  const init = { bubbles: true, button: 0, cancelable: true };
  element.dispatchEvent(
    new PointerEvent("pointerdown", { ...init, pointerType: "mouse" }),
  );
  element.dispatchEvent(new MouseEvent("mousedown", init));
  element.dispatchEvent(
    new PointerEvent("pointerup", { ...init, pointerType: "mouse" }),
  );
  element.dispatchEvent(new MouseEvent("mouseup", init));
  element.dispatchEvent(new MouseEvent("click", init));
}

const trigger = () =>
  document.querySelector<HTMLButtonElement>(
    '[aria-label="editPanel.framePresets.applyToFrame"]',
  );
const menuItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));

async function mount(props: { onPick?: () => void; disabled?: boolean } = {}) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onPick = vi.fn(props.onPick);
  await act(async () => {
    root?.render(
      <FrameSizeMenu
        onPick={onPick}
        {...(props.disabled ? { disabled: true } : {})}
      />,
    );
  });
  return onPick;
}

describe("FrameSizeMenu", () => {
  it("lists every device category as a submenu, in the preset order", async () => {
    await mount();
    await act(async () => press(required(trigger())));
    expect(menuItems().map((item) => item.textContent)).toEqual(
      FRAME_SIZE_PRESET_CATEGORIES.map(
        (category) => `editPanel.framePresets.categories.${category.key}`,
      ),
    );
  });

  it("opens a category's devices with their sizes and picks one", async () => {
    const onPick = await mount();
    await act(async () => press(required(trigger())));
    const phone = required(menuItems()[1]);
    await act(async () => {
      phone.focus();
      phone.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    const device = menuItems().find((item) =>
      item.textContent.startsWith("iPhone 16393×852"),
    );
    expect(device).toBeDefined();
    expect(device?.textContent).toContain("×");
    await act(async () => press(required(device)));
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ name: "iPhone 16", width: 393, height: 852 }),
    );
  });

  it("is disabled when the frame cannot be resized", async () => {
    await mount({ disabled: true });
    expect(trigger()?.hasAttribute("disabled")).toBe(true);
  });
});
