import { blockquoteProps, COLORS } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";

import { Blockquote } from "../../../src/ui/base-ui/blockquote.js";
import { Stack } from "../../../src/ui/base-ui/layout.js";
import { Text } from "../../../src/ui/base-ui/text.js";
import { propControls } from "../prop-controls.js";
import guide from "./blockquote.docs.md?raw";

const controls = propControls(blockquoteProps);

const SAMPLE =
  "Share a working draft before the review. Give everyone time to try the interactions and leave comments on the canvas.";

const meta = {
  title: "Typography/Blockquote",
  component: Blockquote,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { ...controls.args, children: SAMPLE },
  argTypes: controls.argTypes,
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Blockquote>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A blockquote with the props from the controls. */
export const Playground: Story = {
  render: (args) => (
    <Stack gap={3}>
      <Text as="p" size="3">
        Our team starts each critique with a shared file.
      </Text>
      <Stack render={<figure />} gap={2}>
        <Blockquote {...args} />
        <figcaption className="text-xs text-fg-muted">
          Design handbook, “Preparing for critique”
        </figcaption>
      </Stack>
    </Stack>
  ),
};

/** Each color colors the rule and the text, then in high contrast. */
export const Colors: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      {[false, true].map((highContrast) =>
        COLORS.map((color) => (
          <Blockquote
            key={`${color}-${String(highContrast)}`}
            color={color}
            highContrast={highContrast}
          >
            {color}
            {highContrast ? ", high contrast" : ""}
          </Blockquote>
        )),
      )}
    </div>
  ),
};
