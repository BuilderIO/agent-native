import { toolbarProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconBold,
  IconItalic,
  IconLink,
  IconUnderline,
} from "@tabler/icons-react";
import { useState } from "react";
import { expect } from "storybook/test";

import { Toggle } from "../../../src/ui/base-ui/toggle.js";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  type ToolbarProps,
  ToolbarSeparator,
} from "../../../src/ui/base-ui/toolbar.js";
import { propControls } from "../prop-controls.js";
import guide from "./toolbar.docs.md?raw";

const controls = propControls(toolbarProps);

const meta = {
  title: "Components/Toolbar",
  component: Toolbar,
  parameters: { docs: { description: { component: guide } }, layout: "padded" },
  args: controls.args,
  argTypes: controls.argTypes,
} satisfies Meta<typeof Toolbar>;

export default meta;

type Story = StoryObj<typeof meta>;

const styles = [
  ["Bold", IconBold],
  ["Italic", IconItalic],
  ["Underline", IconUnderline],
] as const;

function Format({ preview, ...props }: ToolbarProps & { preview?: boolean }) {
  const [marks, setMarks] = useState(["Bold"]);
  return (
    <div className="grid justify-items-start gap-3">
      <Toolbar aria-label="Format" {...props}>
        <ToolbarGroup aria-label="Style">
          {styles.map(([label, Icon]) => (
            <ToolbarButton
              key={label}
              render={
                <Toggle
                  color="gray"
                  aria-label={label}
                  pressed={marks.includes(label)}
                  onPressedChange={(pressed) =>
                    setMarks((current) =>
                      pressed
                        ? [...current, label]
                        : current.filter((mark) => mark !== label),
                    )
                  }
                />
              }
            >
              <Icon />
            </ToolbarButton>
          ))}
        </ToolbarGroup>
        <ToolbarSeparator />
        {!preview && (
          <ToolbarButton aria-label="Insert link">
            <IconLink />
          </ToolbarButton>
        )}
        <ToolbarButton
          disabled={!preview || !marks.length}
          onClick={() => setMarks([])}
        >
          Clear formatting
        </ToolbarButton>
      </Toolbar>
      {preview && (
        <p className="rounded-card border border-line px-4 py-3 text-sm">
          Explore{" "}
          <mark
            className="bg-fill-brand-subtle text-fg"
            style={{
              fontWeight: marks.includes("Bold") ? "bold" : "normal",
              fontStyle: marks.includes("Italic") ? "italic" : "normal",
              textDecoration: marks.includes("Underline")
                ? "underline"
                : "none",
            }}
          >
            Paper Studies
          </mark>{" "}
          at the gallery.
        </p>
      )}
    </div>
  );
}

/** The toolbar with the size from the controls. */
export const Playground: Story = {
  render: (args) => <Format {...args} preview />,
  play: async ({ canvas, userEvent }) => {
    const selection = canvas.getByText("Paper Studies");
    const clear = canvas.getByRole("button", { name: "Clear formatting" });
    await userEvent.click(canvas.getByRole("button", { name: "Italic" }));
    await expect(selection).toHaveStyle({ fontStyle: "italic" });
    await userEvent.click(clear);
    await expect(selection).toHaveStyle({ fontStyle: "normal" });
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await expect(selection).toHaveStyle({ fontWeight: "700" });
  },
};

/** md and sm: every button and toggle in it takes the 24 or 20px height. */
export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-4">
      {toolbarProps.size.values.map((size) => (
        <Format key={size} {...args} size={size} />
      ))}
    </div>
  ),
};

/** Toggles in a group, a separator, a button, a disabled button, and vertical. */
export const States: Story = {
  render: (args) => (
    <div className="flex items-start gap-8">
      <Format {...args} />
      <Format {...args} orientation="vertical" />
    </div>
  ),
};
