import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconGridDots } from "@tabler/icons-react";
import { expect } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from "../../../src/ui/base-ui/empty.js";
import guide from "./empty.docs.md?raw";

const meta = {
  title: "Patterns/Empty",
  component: Empty,
  parameters: { docs: { description: { component: guide } } },
} satisfies Meta;

export default meta;

export const States: StoryObj = {
  render: () => (
    <div style={{ display: "flex", inlineSize: 320, blockSize: 480 }}>
      <Empty>
        <EmptyIcon>
          <IconGridDots />
        </EmptyIcon>
        <EmptyTitle>Tokens</EmptyTitle>
        <EmptyDescription>
          Create tokens to get started, or explore the starter theme.
        </EmptyDescription>
        <EmptyActions>
          <Button size="md">Use starter theme</Button>
          <Button size="md" variant="outline" color="gray">
            Create token
          </Button>
        </EmptyActions>
      </Empty>
    </div>
  ),
  play: async ({ canvas }) => {
    const buttons = canvas
      .getAllByRole("button")
      .map((button) => button.textContent);
    await expect(buttons).toEqual(["Use starter theme", "Create token"]);
  },
};
