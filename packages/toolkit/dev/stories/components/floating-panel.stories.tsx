import { floatingPanelProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../../../src/ui/base-ui/button.js";
import { FloatingPanel } from "../../../src/ui/base-ui/floating-panel.js";
import { propControls } from "../prop-controls.js";
import guide from "./floating-panel.docs.md?raw";

const controls = propControls(floatingPanelProps);

const meta = {
  title: "Components/FloatingPanel",
  component: FloatingPanel,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: {
    ...controls.args,
    children: (
      <div className="flex gap-1">
        <Button variant="ghost">Undo</Button>
        <Button variant="ghost">Redo</Button>
      </div>
    ),
  },
  argTypes: controls.argTypes,
} satisfies Meta<typeof FloatingPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The panel with the props from the controls. */
export const Playground: Story = {};

/** Each step of padding. */
export const Padding: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-4">
      {floatingPanelProps.padding.values.map((padding) => (
        <FloatingPanel key={padding} {...args} padding={padding}>
          <Button variant="ghost">{padding}</Button>
        </FloatingPanel>
      ))}
    </div>
  ),
};
