import { imagePanelProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, fn } from "storybook/test";

import { ImagePanel } from "../../../src/ui/base-ui/image-panel.js";
import { propControls } from "../prop-controls.js";
import guide from "./image-panel.docs.md?raw";

const controls = propControls(imagePanelProps);

const meta = {
  title: "Components/Image Panel",
  component: ImagePanel,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: {
    ...controls.args,
    onFiles: fn(),
    onMake: fn(),
    loading: false,
    disabled: false,
  },
  argTypes: controls.argTypes,
  decorators: [
    (Story) => (
      <div className="flex h-56 w-64 flex-col">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ImagePanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The panel with the props from the controls. */
export const Playground: Story = {};

/** Without Make an image, only Upload image is offered. */
export const UploadOnly: Story = { args: { onMake: undefined } };

/** The buttons while an upload runs and when the panel is off. */
export const States: Story = {
  render: (args) => (
    <div className="flex flex-col gap-2">
      <ImagePanel {...args} loading />
      <ImagePanel {...args} disabled />
    </div>
  ),
};

/** A chosen image fills the panel behind the buttons. */
export const WithImage: Story = {
  args: {
    src: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='48'><rect width='64' height='48' fill='%230a6bd6'/></svg>",
  },
};

function DropDemo(args: React.ComponentProps<typeof ImagePanel>) {
  const [name, setName] = React.useState("none");
  return (
    <>
      <ImagePanel
        {...args}
        onFiles={(files) => setName(files.at(0)?.name ?? "none")}
      />
      <output className="mt-2 text-xs text-fg-muted" aria-label="Dropped">
        Dropped file: <span>{name}</span>
      </output>
    </>
  );
}

/** Dropping an image file calls onFiles; other files are ignored. */
export const Drop: Story = {
  render: (args) => <DropDemo {...args} />,
  play: async ({ canvas }) => {
    const panel = canvas.getByRole("group", { name: "Image" });
    const file = new File(["x"], "pic.png", { type: "image/png" });
    const text = new File(["x"], "notes.txt", { type: "text/plain" });
    const drop = (files: File[]) => {
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", { value: { files } });
      panel.dispatchEvent(event);
    };
    drop([text]);
    await expect(canvas.getByLabelText("Dropped")).toHaveTextContent("none");
    drop([file]);
    await expect(await canvas.findByText("pic.png")).toBeInTheDocument();
  },
};
