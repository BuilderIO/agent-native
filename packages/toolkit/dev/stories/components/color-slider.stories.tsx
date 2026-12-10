import { colorSliderProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect } from "storybook/test";

import { ColorSlider } from "../../../src/ui/base-ui/color-slider.js";
import { propControls } from "../prop-controls.js";
import guide from "./color-slider.docs.md?raw";

const controls = propControls(colorSliderProps);

const meta = {
  title: "Components/Color Slider",
  component: ColorSlider,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: {
    ...controls.args,
    channel: "hue",
    label: "Hue",
    defaultValue: 211,
    disabled: false,
  },
  argTypes: {
    ...controls.argTypes,
    channel: { control: "inline-radio", options: ["hue", "alpha"] },
  },
  decorators: [
    (Story) => (
      <div className="w-64">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ColorSlider>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The slider with the props from the controls. */
export const Playground: Story = {};

/** Hue over the spectrum and alpha over the transparency grid. */
export const Channels: Story = {
  render: (args) => (
    <div className="flex flex-col gap-2">
      <ColorSlider {...args} channel="hue" label="Hue" defaultValue={211} />
      <ColorSlider
        {...args}
        channel="alpha"
        label="Opacity"
        color="#0a6bd6"
        defaultValue={60}
      />
      <ColorSlider
        {...args}
        channel="alpha"
        label="Opacity"
        color="#0a6bd6"
        defaultValue={60}
        disabled
      />
    </div>
  ),
};

function Live() {
  const [value, setValue] = React.useState(100);
  return (
    <ColorSlider
      channel="hue"
      label="Hue"
      value={value}
      onValueChange={setValue}
    />
  );
}

/** Arrow keys step by one and Page keys by ten. */
export const Keyboard: Story = {
  render: () => <Live />,
  play: async ({ canvas, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Hue" });
    thumb.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(thumb).toHaveAttribute("aria-valuetext", "102°");
    await userEvent.keyboard("{PageUp}");
    await expect(thumb).toHaveAttribute("aria-valuetext", "112°");
  },
};

/** A press on the track moves the thumb there. */
export const Pointer: Story = {
  render: () => <Live />,
  play: async ({ canvas, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Hue" });
    const track = thumb.closest(".color-slider-track") as HTMLElement;
    const rect = track.getBoundingClientRect();
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: track,
        coords: { clientX: rect.left + rect.width / 2, clientY: rect.top + 4 },
      },
      "[/MouseLeft]",
    ]);
    await expect(Number(thumb.getAttribute("aria-valuenow"))).toBeGreaterThan(
      150,
    );
  },
};
