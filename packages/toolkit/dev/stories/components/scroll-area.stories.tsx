import { scrollAreaProps } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";

import { ScrollArea } from "../../../src/ui/base-ui/scroll-area.js";
import { propControls } from "../prop-controls.js";
import guide from "./scroll-area.docs.md?raw";

const controls = propControls(scrollAreaProps);

const artboards = [
  ["Cover", "1440 × 900", "Ready"],
  ["Overview", "1440 × 1080", "Review"],
  ["Asset library", "1280 × 800", "Ready"],
  ["Color inspector", "320 × 640", "Draft"],
  ["Layers", "280 × 720", "Ready"],
  ["Export options", "480 × 360", "Draft"],
  ["Mobile preview", "390 × 844", "Review"],
  ["Shared links", "640 × 480", "Draft"],
  ["Keyboard shortcuts", "720 × 560", "Ready"],
  ["Preferences", "960 × 720", "Review"],
];

function artboardRows(scrollbars: "both" | "vertical" | "horizontal" = "both") {
  const visible =
    scrollbars === "horizontal" ? artboards.slice(0, 4) : artboards;
  const vertical = scrollbars === "vertical";
  return (
    <ul
      aria-label="Artboards"
      className="m-0 grid w-max list-none gap-3 p-3 text-xs"
    >
      {visible.map(([name, size, status]) => (
        <li
          key={name}
          className={
            vertical
              ? "grid grid-cols-[7rem_4rem] gap-3"
              : "grid grid-cols-[7rem_5rem_4rem] gap-3"
          }
        >
          <span>{name}</span>
          {!vertical && (
            <span className="text-fg-muted tabular-nums">{size}</span>
          )}
          <span className="text-fg-muted">{status}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: "Components/Scroll Area",
  component: ScrollArea,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { ...controls.args, children: artboardRows() },
  argTypes: controls.argTypes,
} satisfies Meta<typeof ScrollArea>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Content taller and wider than its box, with the props from the controls. */
export const Playground: Story = {
  render: (args) => (
    <div className="flex h-40 w-56 rounded-control border border-line">
      <ScrollArea {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByText("Cover"));
  },
};

/** Each choice of scrollbars. */
export const Scrollbars: Story = {
  render: () => (
    <div className="flex flex-wrap gap-4">
      {scrollAreaProps.scrollbars.values.map((scrollbars) => (
        <div key={scrollbars} className="grid gap-2">
          <span className="text-xs text-fg-muted">{scrollbars}</span>
          <div className="flex h-40 w-56 rounded-control border border-line">
            <ScrollArea scrollbars={scrollbars}>
              {artboardRows(scrollbars)}
            </ScrollArea>
          </div>
        </div>
      ))}
    </div>
  ),
};
