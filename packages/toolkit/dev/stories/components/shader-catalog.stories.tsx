import { shaderCatalogProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconSparkles } from "@tabler/icons-react";
import * as React from "react";
import { expect } from "storybook/test";

import {
  ShaderCatalog,
  ShaderCatalogItem,
  ShaderCatalogSection,
} from "../../../src/ui/base-ui/shader-catalog.js";
import { propControls } from "../prop-controls.js";
import guide from "./shader-catalog.docs.md?raw";

const controls = propControls(shaderCatalogProps);

const presets = [
  {
    id: "mesh",
    name: "Mesh Gradient",
    background: "linear-gradient(135deg, #ff9a9e, #a18cd1)",
  },
  {
    id: "wave",
    name: "Glowing Wave",
    background:
      "linear-gradient(180deg, #05070f 40%, #59d9ff 50%, #05070f 60%)",
  },
  {
    id: "caustics",
    name: "Water Caustics",
    background: "radial-gradient(circle at 30% 35%, #7fd4ff55, #06283d)",
  },
  {
    id: "noise",
    name: "Fractal Noise",
    background: "radial-gradient(circle at 40% 30%, #e0aaff66, #10002b)",
  },
];

function Catalog({
  initialQuery = "",
  initialSelection = "wave",
  ...props
}: React.ComponentProps<typeof ShaderCatalog> & {
  initialQuery?: string;
  initialSelection?: string;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [selected, setSelected] = React.useState(initialSelection);
  const shown = presets.filter((preset) =>
    preset.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <ShaderCatalog {...props} query={query} onQueryChange={setQuery}>
      <ShaderCatalogSection heading="Created by you">
        <ShaderCatalogItem name="Create with AI" preview={<IconSparkles />} />
      </ShaderCatalogSection>
      <ShaderCatalogSection heading="Presets">
        {shown.map((preset) => (
          <ShaderCatalogItem
            key={preset.id}
            name={preset.name}
            previewBackground={preset.background}
            selected={selected === preset.id}
            onClick={() => setSelected(preset.id)}
          />
        ))}
      </ShaderCatalogSection>
    </ShaderCatalog>
  );
}

const meta = {
  title: "Components/Shader Catalog",
  component: ShaderCatalog,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { ...controls.args },
  argTypes: controls.argTypes,
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ShaderCatalog>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The catalog with the props from the controls. */
export const Playground: Story = {
  render: (args) => <Catalog {...args} initialSelection="noise" />,
};

/** Choosing a preset moves the pressed state and the ring. */
export const Selection: Story = {
  render: (args) => <Catalog {...args} />,
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole("button", { name: "Glowing Wave" }),
    ).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(
      canvas.getByRole("button", { name: "Mesh Gradient" }),
    );
    await expect(
      canvas.getByRole("button", { name: "Mesh Gradient" }),
    ).toHaveAttribute("aria-pressed", "true");
  },
};

/** Typing in the search field narrows the presets. */
export const Search: Story = {
  render: (args) => <Catalog {...args} initialQuery="Water" />,
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole("button", { name: "Water Caustics" }),
    ).toBeVisible();
    await userEvent.clear(
      canvas.getByRole("searchbox", { name: "Search shaders" }),
    );
    await userEvent.type(
      canvas.getByRole("searchbox", { name: "Search shaders" }),
      "wave",
    );
    await expect(
      canvas.queryByRole("button", { name: "Water Caustics" }),
    ).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Glowing Wave" }),
    ).toBeInTheDocument();
  },
};
