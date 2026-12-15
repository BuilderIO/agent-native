import { COLORS, tabNavProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconActivity,
  IconLayoutGrid,
  IconSettings,
} from "@tabler/icons-react";
import { useState } from "react";
import { expect } from "storybook/test";

import {
  TabNav,
  TabNavLink,
  type TabNavProps,
} from "../../../src/ui/base-ui/tab-nav.js";
import { propControls } from "../prop-controls.js";
import guide from "./tab-nav.docs.md?raw";

const controls = propControls(tabNavProps);

const PAGES = [
  {
    name: "Overview",
    icon: IconLayoutGrid,
    summary: "Three artboards are ready for review.",
  },
  {
    name: "Activity",
    icon: IconActivity,
    summary: "Ada updated the cover artwork.",
  },
  {
    name: "Settings",
    icon: IconSettings,
    summary: "Only invited editors can make changes.",
  },
];

function Example({
  destination,
  icons,
  ...props
}: TabNavProps & { destination?: boolean; icons?: boolean }) {
  const [current, setCurrent] = useState(PAGES[0]);
  return (
    <div>
      <TabNav aria-label="Project" {...props}>
        {PAGES.map((page) => (
          <TabNavLink
            key={page.name}
            href={`#project/${page.name.toLowerCase()}`}
            active={page === current}
            onClick={(event) => {
              event.preventDefault();
              setCurrent(page);
            }}
          >
            {icons && <page.icon aria-hidden />}
            {page.name}
          </TabNavLink>
        ))}
      </TabNav>
      {destination && (
        <div aria-live="polite" className="mt-4 grid gap-1">
          <span className="font-mono text-xs text-fg-muted">
            /project/{current.name.toLowerCase()}
          </span>
          <p className="text-sm">{current.summary}</p>
        </div>
      )}
    </div>
  );
}

const meta = {
  title: "Components/Tab Nav",
  component: TabNav,
  parameters: { docs: { description: { component: guide } }, layout: "padded" },
  args: controls.args,
  argTypes: controls.argTypes,
  render: (args) => <Example {...args} destination />,
} satisfies Meta<typeof TabNav>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The links with the props from the controls. */
export const Playground: Story = {
  play: async ({ canvas, userEvent }) => {
    const activity = canvas.getByRole("link", { name: "Activity" });
    await userEvent.click(activity);
    await expect(activity).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByText("/project/activity")).toBeVisible();
    await userEvent.click(canvas.getByRole("link", { name: "Overview" }));
    await expect(canvas.getByText("/project/overview")).toBeVisible();
  },
};

/** The current page's underline in every color, then in high contrast. */
export const Colors: Story = {
  render: (args) => (
    <div className="grid grid-cols-2 gap-6">
      {[false, true].map((highContrast) => (
        <div key={String(highContrast)} className="flex flex-col gap-6">
          {COLORS.map((color) => (
            <div key={color} className="flex flex-col gap-1">
              <span className="text-xs text-fg-muted">
                {color}
                {highContrast ? ", high contrast" : ""}
              </span>
              <Example
                {...args}
                color={color}
                highContrast={highContrast}
                aria-label={`Project, ${color}${highContrast ? ", high contrast" : ""}`}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** The links at the start, center and end of a full-width row. */
export const Justify: Story = {
  render: (args) => (
    <div className="flex w-[480px] flex-col gap-6">
      {tabNavProps.justify.values.map((justify) => (
        <Example
          key={justify}
          {...args}
          justify={justify}
          aria-label={`Project, ${justify}`}
        />
      ))}
    </div>
  ),
};

/** Icons beside the labels. */
export const WithIcons: Story = {
  render: (args) => <Example {...args} icons destination />,
};
