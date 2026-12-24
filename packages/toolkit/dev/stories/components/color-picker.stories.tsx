import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, waitFor, within } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import {
  ColorPicker,
  type ColorPickerProps,
} from "../../../src/ui/base-ui/color-picker.js";
import { PaintPickerPopup } from "../../../src/ui/base-ui/paint-picker.js";
import { Popover, PopoverTrigger } from "../../../src/ui/base-ui/popover.js";
import guide from "./color-picker.docs.md?raw";

const meta = {
  title: "Components/Color Picker",
  component: ColorPicker,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { defaultValue: "#0a6bd6", disabled: false },
  decorators: [
    (Story, context) =>
      context.name === "Formats" ? (
        <Story />
      ) : (
        <div className="w-72 rounded-control bg-surface-raised">
          <Story />
        </div>
      ),
  ],
} satisfies Meta<typeof ColorPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

function Live(props: ColorPickerProps) {
  const [value, setValue] = React.useState(props.defaultValue ?? "#0a6bd6");
  return (
    <div className="flex flex-col gap-2">
      <ColorPicker {...props} value={value} onValueChange={setValue} />
      <code className="px-2 pb-2 text-xs text-fg-muted" data-testid="value">
        {value}
      </code>
    </div>
  );
}

/** The picker with the props from the controls. */
export const Playground: Story = {
  render: (args) => <Live {...args} />,
};

/** The picker in a PaintPickerPopup, as the editor composes it. */
export const InPopover: Story = {
  parameters: { docs: { story: { inline: false, height: "640px" } } },
  render: (args) => (
    <Popover defaultOpen>
      <PopoverTrigger render={<Button variant="surface" color="gray" />}>
        Fill
      </PopoverTrigger>
      <PaintPickerPopup pane="solid" tab="custom" onTabChange={() => {}}>
        <ColorPicker {...args} />
      </PaintPickerPopup>
    </Popover>
  ),
};

/** Each format's channel fields. */
export const Formats: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      {(["hex", "rgb", "hsl", "hsb", "p3", "oklch"] as const).map((format) => (
        <div key={format} className="w-72 rounded-control bg-surface-raised">
          <ColorPicker {...args} defaultFormat={format} />
        </div>
      ))}
    </div>
  ),
};

/** Translucent colors keep their opacity across formats. */
export const Translucent: Story = {
  render: (args) => <Live {...args} defaultValue="#0a6bd680" />,
};

/** A Display P3 color keeps its authored digits and reports the CSS it was written in. */
export const WideGamut: Story = {
  render: (args) => (
    <Live {...args} defaultValue="color(display-p3 0.1234 0.5 0.9)" />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Red" })).toHaveValue(
      "0.123",
    );
  },
};

/** A color for something that reads only opaque sRGB: no opacity, no wide formats. */
export const Opaque: Story = {
  args: { opaque: true },
};

/** Disabled. */
export const Disabled: Story = {
  args: { disabled: true },
};

/** Switching the format select changes the fields; the complete value keeps its own format. */
export const FormatSelect: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("combobox", { name: "Color format" }),
    );
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole("option", { name: "OKLCH" }));
    // The list stays mounted while it fades out, but takes no pointer input.
    await expect(page.queryByRole("option", { name: "RGB" })).toBeNull();
    await expect(canvas.getByRole("textbox", { name: "Chroma" })).toHaveValue(
      "0.183",
    );
    await expect(
      (canvas.getByRole("textbox", { name: "Color value" }) as HTMLInputElement)
        .value,
    ).toMatch(/^oklch\(/);
    await userEvent.click(
      canvas.getByRole("combobox", { name: "Color format" }),
    );
    await userEvent.click(await page.findByRole("option", { name: "RGB" }));
    await expect(canvas.getByRole("textbox", { name: "Blue" })).toHaveValue(
      "214",
    );
  },
};

/** Keys move the area and the sliders, and typed values commit on Enter. */
export const Keyboard: Story = {
  render: (args) => <Live {...args} defaultValue="#ff0000" />,
  play: async ({ canvas, userEvent }) => {
    const area = canvas.getByRole("slider", { name: "Color area" });
    area.focus();
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    await expect(canvas.getByTestId("value")).toHaveTextContent("#ff1919");
    await userEvent.keyboard("{End}{ArrowDown}");
    await waitFor(() =>
      expect(canvas.getByRole("textbox", { name: "Hex color" })).toHaveValue(
        "FC0000",
      ),
    );
    const hex = canvas.getByRole("textbox", { name: "Hex color" });
    await userEvent.clear(hex);
    await userEvent.type(hex, "336699{Enter}");
    await expect(canvas.getByTestId("value")).toHaveTextContent("#336699");
    const hue = canvas.getByRole("slider", { name: "Hue" });
    hue.focus();
    await userEvent.keyboard("{PageUp}");
    await expect(hue).toHaveAttribute("aria-valuetext", "220°");
  },
};

/** A press on the area, the hue track and the opacity track each change the color. */
export const Pointer: Story = {
  render: (args) => <Live {...args} defaultValue="#ff0000" />,
  play: async ({ canvas, userEvent }) => {
    const area = canvas.getByRole("slider", { name: "Color area" });
    const rect = area.getBoundingClientRect();
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: area,
        coords: { clientX: rect.left, clientY: rect.bottom },
      },
      "[/MouseLeft]",
    ]);
    await expect(canvas.getByTestId("value")).toHaveTextContent("#000000");
    const alpha = canvas
      .getByRole("slider", { name: "Opacity" })
      .closest(".color-slider-track") as HTMLElement;
    const track = alpha.getBoundingClientRect();
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: alpha,
        coords: {
          clientX: track.left + track.width / 2,
          clientY: track.top + 4,
        },
      },
      "[/MouseLeft]",
    ]);
    await expect(canvas.getByTestId("value")).toHaveTextContent(
      /^rgba\(0, 0, 0, 0\.\d+\)$/,
    );
  },
};
