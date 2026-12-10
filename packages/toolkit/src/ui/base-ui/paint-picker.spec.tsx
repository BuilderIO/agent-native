// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PAINT_PICKER_HEIGHT,
  PaintPickerImagePane,
  PaintPickerPopup,
} from "./paint-picker.js";
import { Popover } from "./popover.js";

afterEach(cleanup);

const types = [
  { id: "solid", label: "Solid", icon: <i />, active: true, onSelect: vi.fn() },
  {
    id: "image",
    label: "Image",
    icon: <i />,
    active: false,
    onSelect: vi.fn(),
  },
];

function open(props: React.ComponentProps<typeof PaintPickerPopup>) {
  return render(
    <Popover open>
      <PaintPickerPopup {...props} />
    </Popover>,
  );
}

describe("PaintPickerPopup", () => {
  it("is as tall as its pane, header included", () => {
    open({ pane: "gradient", onTabChange: () => {}, children: "x" });
    expect(
      (document.querySelector(".paint-picker") as HTMLElement).style.height,
    ).toBe(`${PAINT_PICKER_HEIGHT.gradient}px`);
  });

  it("gives the header's 40px back without tabs", () => {
    open({ pane: "solid", children: "x" });
    expect(
      (document.querySelector(".paint-picker") as HTMLElement).style.height,
    ).toBe(`${PAINT_PICKER_HEIGHT.solid - 40}px`);
    expect(screen.queryByRole("tab", { name: "Custom" })).toBeNull();
  });

  it("switches tabs and closes from the header", () => {
    const onTabChange = vi.fn();
    const onClose = vi.fn();
    open({ pane: "solid", tab: "custom", onTabChange, onClose, children: "x" });
    fireEvent.click(screen.getByRole("tab", { name: "Tokens" }));
    expect(onTabChange).toHaveBeenCalledWith("tokens");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("selects a paint type and marks the active one", () => {
    open({ pane: "solid", paintTypes: types, children: "x" });
    expect(
      screen
        .getByRole("button", { name: "Solid" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Image" }));
    expect(types[1]?.onSelect).toHaveBeenCalledOnce();
  });

  it("leaves out the row for a single paint type with nothing at its right", () => {
    open({ pane: "solid", paintTypes: types.slice(0, 1), children: "x" });
    expect(document.querySelector(".paint-picker-types")).toBeNull();
  });

  it("puts blend and contrast at the right end of the row", () => {
    const onToggle = vi.fn();
    open({
      pane: "solid",
      paintTypes: types,
      blend: {
        label: "Blend",
        value: "normal",
        groups: [[{ value: "normal", label: "Normal" }]],
        onChange: () => {},
      },
      contrast: { label: "Contrast", pressed: false, onToggle },
      children: "x",
    });
    const actions = document.querySelector(".paint-picker-actions");
    expect(actions?.querySelectorAll("button")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Contrast" }));
    expect(onToggle).toHaveBeenCalledOnce();
  });
});

describe("PaintPickerImagePane", () => {
  it("holds the drop zone over a footer", () => {
    render(
      <PaintPickerImagePane footer={<span>footer</span>}>
        <span>drop</span>
      </PaintPickerImagePane>,
    );
    expect(
      document.querySelector(".paint-picker-image-drop")?.textContent,
    ).toBe("drop");
    expect(
      document.querySelector(".paint-picker-image-footer")?.textContent,
    ).toBe("footer");
  });
});
