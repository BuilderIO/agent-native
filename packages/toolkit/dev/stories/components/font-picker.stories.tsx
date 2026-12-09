import { fontPickerProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, waitFor, within } from "storybook/test";

import {
  FontPicker,
  type FontPickerProps,
  type FontPickerTokens,
} from "../../../src/ui/base-ui/font-picker.js";
import { propControls } from "../prop-controls.js";
import guide from "./font-picker.docs.md?raw";

const controls = propControls(fontPickerProps);

const TOKENS: FontPickerTokens = {
  status: "ready",
  tokens: [
    {
      name: "Heading",
      cssVar: "--font-heading",
      value: "'Playfair Display', serif",
    },
    { name: "Body", cssVar: "--font-body", value: "'Inter', sans-serif" },
    {
      name: "Code",
      cssVar: "--font-code",
      value: "'JetBrains Mono', monospace",
    },
  ],
};

const meta = {
  title: "Components/Font Picker",
  component: FontPicker,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: {
    ...controls.args,
    "aria-label": "Font",
    value: "'Inter', sans-serif",
    onValueChange: () => {},
    disabled: false,
  },
  argTypes: controls.argTypes,
} satisfies Meta<typeof FontPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

function Live(props: FontPickerProps) {
  const [value, setValue] = React.useState(props.value);
  const [uploads, setUploads] = React.useState(0);
  return (
    <div className="flex w-60 flex-col items-stretch gap-2">
      <FontPicker
        {...props}
        value={value}
        onValueChange={setValue}
        tokens={TOKENS}
        documentFonts={["Playfair Display", "Inter"]}
        onUpload={() => setUploads((count) => count + 1)}
      />
      <code className="text-xs text-fg-muted">font-family: {value}</code>
      {uploads > 0 && (
        <output className="text-xs text-fg-muted">Uploads: {uploads}</output>
      )}
    </div>
  );
}

const settled = (canvasElement: HTMLElement) =>
  waitFor(
    async () => {
      const doc = canvasElement.ownerDocument;
      await expect(
        doc.querySelector('[data-font-preview="pending"]'),
      ).toBeNull();
      await expect(doc.getAnimations()).toHaveLength(0);
    },
    { timeout: 8000 },
  );

/** The picker with the props from the controls. */
export const Playground: Story = {
  render: (args) => <Live {...args} />,
};

/** Open on Fonts: search, the sources menu, Add font, and the list. */
export const Open: Story = {
  parameters: {
    docs: { story: { inline: false, autoplay: true, height: "640px" } },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Font" }));
    const page = within(canvasElement.ownerDocument.body);
    const search = await page.findByRole("combobox", { name: "Search" });
    await waitFor(() => expect(search).toHaveFocus());
    await settled(canvasElement);
  },
};

/** A token value opens on Tokens with its token checked. */
export const Tokens: Story = {
  parameters: {
    docs: { story: { inline: false, autoplay: true, height: "640px" } },
  },
  args: { value: "var(--font-heading)" },
  render: (args) => <Live {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Font" }));
    const page = within(canvasElement.ownerDocument.body);
    const selected = await page.findByRole("option", { selected: true });
    await expect(selected).toHaveTextContent("Heading");
    await settled(canvasElement);
  },
};

/** Loading, error and empty token lists each read as their own state. */
export const TokenStates: Story = {
  render: (args) => (
    <div className="flex w-60 flex-col gap-2">
      <span className="text-xs text-fg-muted">Loading tokens</span>
      <FontPicker
        {...args}
        aria-label="Loading"
        tokens={{ status: "loading" }}
      />
      <span className="mt-2 text-xs text-fg-muted">Token request failed</span>
      <FontPicker {...args} aria-label="Error" tokens={{ status: "error" }} />
      <span className="mt-2 text-xs text-fg-muted">No tokens defined</span>
      <FontPicker
        {...args}
        aria-label="Empty"
        tokens={{ status: "ready", tokens: [] }}
      />
    </div>
  ),
};

/** Mixed and disabled triggers. */
export const States: Story = {
  render: (args) => (
    <div className="flex w-60 flex-col gap-2">
      <FontPicker {...args} mixed />
      <FontPicker {...args} disabled />
    </div>
  ),
};
