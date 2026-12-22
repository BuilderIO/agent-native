import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import {
  ToolHint,
  ToolHintActions,
  ToolHintKey,
  ToolHintKeys,
  ToolHintLabel,
  ToolHintLead,
  ToolHintText,
} from "../../../src/ui/base-ui/tool-hint.js";
import guide from "./tool-hint.docs.md?raw";

const meta = {
  title: "Components/Tool Hint",
  component: ToolHint,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
} satisfies Meta<typeof ToolHint>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A tool with an action: the path is finished with Enter or Done. */
export const WithAction: Story = {
  render: () => (
    <ToolHint>
      <ToolHintLabel>Pen</ToolHintLabel>
      <ToolHintText>Click to place points</ToolHintText>
      <ToolHintKeys>
        <ToolHintKey keys="Enter">Finish</ToolHintKey>
        <ToolHintKey keys="Esc">Exit</ToolHintKey>
      </ToolHintKeys>
      <ToolHintActions>
        <Button>Done</Button>
      </ToolHintActions>
    </ToolHint>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Done" })).toBeVisible();
  },
};

/** A tool with nothing to finish: the name, the instruction and the way out. */
export const KeysOnly: Story = {
  render: () => (
    <ToolHint>
      <ToolHintLabel>Comment</ToolHintLabel>
      <ToolHintText>Click anywhere to pin feedback</ToolHintText>
      <ToolHintKeys>
        <ToolHintKey keys="Esc">Exit</ToolHintKey>
      </ToolHintKeys>
    </ToolHint>
  ),
};

/** A state the viewer is in: the accent outline, a dot, and the way out. */
export const Accent: Story = {
  render: () => (
    <ToolHint tone="accent">
      <ToolHintLead dot />
      <ToolHintLabel>Spotlighting you · 2 of 3 accepted</ToolHintLabel>
      <ToolHintActions>
        <Button variant="soft" color="gray">
          Stop
        </Button>
      </ToolHintActions>
    </ToolHint>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status").dataset.tone).toBe("accent");
  },
};

/** A question put to the viewer: a hairline, the person's initial, two answers. */
export const Question: Story = {
  render: () => (
    <ToolHint tone="outline">
      <ToolHintLead
        style={
          {
            "--tool-hint-lead-fill": "var(--info-solid)",
          } as React.CSSProperties
        }
      >
        S
      </ToolHintLead>
      <ToolHintLabel>Shawn would like to spotlight</ToolHintLabel>
      <ToolHintActions>
        <Button variant="soft" color="gray">
          Deny
        </Button>
        <Button>Accept</Button>
      </ToolHintActions>
    </ToolHint>
  ),
};
