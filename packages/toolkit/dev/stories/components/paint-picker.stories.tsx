import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, within } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import { ColorPicker } from "../../../src/ui/base-ui/color-picker.js";
import {
  GradientPane,
  type GradientPaneValue,
} from "../../../src/ui/base-ui/gradient-pane.js";
import { ImagePanel } from "../../../src/ui/base-ui/image-panel.js";
import {
  PaintIconGradient,
  PaintIconImage,
  PaintIconShader,
  PaintIconSolid,
} from "../../../src/ui/base-ui/paint-picker-icons.js";
import {
  PaintPickerImagePane,
  PaintPickerPopup,
  type PaintPickerPane,
  type PaintPickerTab,
} from "../../../src/ui/base-ui/paint-picker.js";
import { Popover, PopoverTrigger } from "../../../src/ui/base-ui/popover.js";
import {
  ShaderCatalog,
  ShaderCatalogItem,
  ShaderCatalogSection,
} from "../../../src/ui/base-ui/shader-catalog.js";
import guide from "./paint-picker.docs.md?raw";

const meta = {
  title: "Components/Paint Picker",
  component: PaintPickerPopup,
  parameters: {
    layout: "padded",
    docs: {
      story: { inline: false, height: "640px" },
      description: { component: guide },
    },
  },
} satisfies Meta<typeof PaintPickerPopup>;

export default meta;

type Story = StoryObj<typeof meta>;

const gradient: GradientPaneValue = {
  kind: "linear",
  angle: 90,
  stops: [
    { id: "a", color: "#171717", position: 0 },
    { id: "b", color: "#0a6bd6", position: 100 },
  ],
};

function Picker({ initial }: { initial: PaintPickerPane }) {
  const [pane, setPane] = React.useState(initial);
  const [tab, setTab] = React.useState<PaintPickerTab>("custom");
  const [value, setValue] = React.useState(gradient);
  const [stop, setStop] = React.useState("a");
  const [shader, setShader] = React.useState("Mesh Gradient");
  const [query, setQuery] = React.useState("");
  const types = [
    { id: "solid", label: "Solid", icon: <PaintIconSolid />, panes: ["solid"] },
    {
      id: "gradient",
      label: "Gradient",
      icon: <PaintIconGradient />,
      panes: ["gradient"],
    },
    { id: "image", label: "Image", icon: <PaintIconImage />, panes: ["image"] },
    {
      id: "shader",
      label: "Shader",
      icon: <PaintIconShader />,
      panes: ["shader"],
    },
  ];
  return (
    <Popover defaultOpen>
      <div className="flex justify-center">
        <PopoverTrigger render={<Button variant="surface" color="gray" />}>
          Fill
        </PopoverTrigger>
      </div>
      <PaintPickerPopup
        align="center"
        pane={tab === "tokens" ? "tokens" : pane}
        tab={tab}
        onTabChange={setTab}
        paintTypes={types.map((type) => ({
          id: type.id,
          label: type.label,
          icon: type.icon,
          active: pane === type.id,
          onSelect: () => setPane(type.id as PaintPickerPane),
        }))}
      >
        {tab === "tokens" ? (
          <p className="p-3 text-fg-muted">Tokens appear here.</p>
        ) : pane === "solid" ? (
          <ColorPicker defaultValue="#0a6bd6" />
        ) : pane === "gradient" ? (
          <GradientPane
            value={value}
            onChange={setValue}
            selectedStopId={stop}
            onSelectedStopChange={setStop}
            kinds={["linear", "radial", "angular", "diamond"]}
            onKindChange={(kind) => setValue({ ...value, kind })}
          />
        ) : pane === "image" ? (
          <PaintPickerImagePane>
            <ImagePanel makeDisabled />
          </PaintPickerImagePane>
        ) : (
          <ShaderCatalog query={query} onQueryChange={setQuery}>
            <ShaderCatalogSection heading="Presets">
              {[
                {
                  name: "Mesh Gradient",
                  background:
                    "radial-gradient(ellipse at 25% 20%, var(--accent-4), transparent 65%), linear-gradient(135deg, var(--accent-10), var(--accent-6))",
                },
                {
                  name: "Glowing Wave",
                  background:
                    "linear-gradient(165deg, var(--gray-12) 30%, var(--accent-9) 47%, var(--accent-2) 50%, var(--accent-9) 53%, var(--gray-12) 70%)",
                },
              ]
                .filter(({ name }) =>
                  name.toLowerCase().includes(query.toLowerCase()),
                )
                .map(({ name, background }) => (
                  <ShaderCatalogItem
                    key={name}
                    name={name}
                    previewBackground={background}
                    selected={shader === name}
                    onClick={() => setShader(name)}
                  />
                ))}
            </ShaderCatalogSection>
          </ShaderCatalog>
        )}
      </PaintPickerPopup>
    </Popover>
  );
}

/** The solid pane at its fixed height. */
export const Solid: Story = {
  args: { pane: "solid" },
  render: () => <Picker initial="solid" />,
};

/** The gradient pane: type select, settings, add stop, the ramp and a row per stop. */
export const Gradient: Story = {
  args: { pane: "gradient" },
  render: () => <Picker initial="gradient" />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      await page.findByRole("button", { name: "Add stop" }),
    ).toBeVisible();
  },
};

/** The image pane. Make an image stays visible and disabled until the action exists. */
export const Image: Story = {
  args: { pane: "image" },
  render: () => <Picker initial="image" />,
};

/** The shader pane. */
export const Shader: Story = {
  args: { pane: "shader" },
  render: () => <Picker initial="shader" />,
};
