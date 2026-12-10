import { floatingPanelProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../../../src/ui/base-ui/button.js";
import { FloatingPanel } from "../../../src/ui/base-ui/floating-panel.js";
import { GridBackdrop } from "../../../src/ui/base-ui/grid-backdrop.js";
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
export const Playground: Story = {
  render: (args) => (
    <div className="relative isolate grid h-48 w-96 max-w-full place-items-center overflow-hidden rounded-lg border border-line-subtle bg-surface-canvas">
      <GridBackdrop />
      <div
        aria-hidden
        className="h-24 w-44 rounded-control border border-line bg-surface-raised shadow-sm"
      />
      <div className="absolute bottom-4">
        <FloatingPanel {...args} />
      </div>
    </div>
  ),
};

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
