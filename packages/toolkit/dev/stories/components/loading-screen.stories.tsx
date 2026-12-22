import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconLayersIntersect } from "@tabler/icons-react";
import { expect } from "storybook/test";

import { LoadingScreen } from "../../../src/ui/base-ui/loading-screen.js";
import guide from "./loading-screen.docs.md?raw";

const meta = {
  title: "Components/Loading Screen",
  component: LoadingScreen,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: {
    label: "Opening design",
    value: 42,
    children: <IconLayersIntersect size={40} stroke={1.5} aria-hidden />,
  },
  decorators: [
    (Story) => (
      <div className="flex h-80 flex-col overflow-hidden rounded-lg border border-line-subtle">
        <div className="border-b border-line-subtle px-3 py-2 text-xs text-fg-muted">
          Autumn campaign
        </div>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LoadingScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A determinate bar under the mark, after the 200ms reveal. */
export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(canvas.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "42",
    );
  },
};

/** The mark alone, for a wait that has no progress to report. */
export const MarkOnly: Story = { args: { value: undefined } };

/** An indeterminate bar, when the work cannot say how far along it is. */
export const Indeterminate: Story = { args: { value: null } };
