import { gridBackdropProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";

import { GridBackdrop } from "../../../src/ui/base-ui/grid-backdrop.js";
import { propControls } from "../prop-controls.js";
import guide from "./grid-backdrop.docs.md?raw";

const controls = propControls(gridBackdropProps);

const meta = {
  title: "Components/GridBackdrop",
  component: GridBackdrop,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: controls.args,
  argTypes: controls.argTypes,
  decorators: [
    (Story) => (
      <div className="relative isolate grid place-items-center h-96 overflow-hidden rounded-lg bg-surface-canvas">
        <Story />
        <div className="grid gap-1 text-xs text-fg-muted">
          Artboard
          <div className="h-24 w-40 rounded-control border border-line bg-surface-raised shadow-sm" />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof GridBackdrop>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Dots or grid lines, from the controls. */
export const Playground: Story = {};

/** Square grid lines. */
export const Grid: Story = { args: { pattern: "grid" } };
