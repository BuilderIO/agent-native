import { colorAreaProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect } from "storybook/test";

import {
  ColorArea,
  type ColorAreaProps,
  type ColorAreaValue,
} from "../../../src/ui/base-ui/color-area.js";
import { propControls } from "../prop-controls.js";
import guide from "./color-area.docs.md?raw";

const controls = propControls(colorAreaProps);

const meta = {
  title: "Components/Color Area",
  component: ColorArea,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { ...controls.args, hue: 211, disabled: false },
  argTypes: controls.argTypes,
  decorators: [
    (Story) => (
      <div className="w-64">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ColorArea>;

export default meta;

type Story = StoryObj<typeof meta>;

function Live(props: ColorAreaProps) {
  const [value, setValue] = React.useState<ColorAreaValue>({
    saturation: 95,
    brightness: 84,
  });
  return <ColorArea {...props} value={value} onValueChange={setValue} />;
}

/** The area with the props from the controls. */
export const Playground: Story = {
  render: (args) => <Live {...args} />,
};

/** The field at several hues. */
export const Hues: Story = {
  render: (args) => (
    <div className="grid grid-cols-2 gap-4">
      {[0, 60, 120, 211, 280, 330].map((hue) => (
        <ColorArea
          key={hue}
          {...args}
          hue={hue}
          defaultValue={{ saturation: 70, brightness: 80 }}
        />
      ))}
    </div>
  ),
};

/** Disabled. */
export const Disabled: Story = {
  render: (args) => (
    <ColorArea
      {...args}
      disabled
      defaultValue={{ saturation: 40, brightness: 60 }}
    />
  ),
};

/** Arrow keys move one step, Shift ten, Page keys brightness, Home and End saturation. */
export const Keyboard: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ canvas, userEvent }) => {
    const area = canvas.getByRole("slider", { name: "Color area" });
    area.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(area).toHaveAttribute(
      "aria-valuetext",
      "Saturation 94%, Brightness 84%",
    );
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await expect(area).toHaveAttribute(
      "aria-valuetext",
      "Saturation 94%, Brightness 74%",
    );
    await userEvent.keyboard("{Home}{PageUp}");
    await expect(area).toHaveAttribute(
      "aria-valuetext",
      "Saturation 0%, Brightness 84%",
    );
  },
};

/** A press moves the thumb to the pointer and a drag follows it. */
export const Pointer: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ canvas, userEvent }) => {
    const area = canvas.getByRole("slider", { name: "Color area" });
    const rect = area.getBoundingClientRect();
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: area,
        coords: { clientX: rect.left, clientY: rect.bottom },
      },
      {
        target: area,
        coords: {
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        },
      },
      "[/MouseLeft]",
    ]);
    await expect(area).toHaveAttribute(
      "aria-valuetext",
      "Saturation 50%, Brightness 50%",
    );
    await expect(area).toHaveFocus();
  },
};
