import {
  selectionHandleProps,
  selectionLabelProps,
  selectionOutlineProps,
  selectionSurfaceProps,
  type SelectionHandleOwnProps,
  type SelectionLabelOwnProps,
  type SelectionOutlineOwnProps,
  type SelectionSurfaceOwnProps,
} from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import {
  SelectionHandle,
  SelectionLabel,
  SelectionOutline,
  SelectionSurface,
} from "../../../src/ui/base-ui/canvas-selection.js";
import { propControls } from "../prop-controls.js";
import guide from "./canvas-selection.docs.md?raw";

type SampleProps = SelectionSurfaceOwnProps &
  Pick<SelectionOutlineOwnProps, "dashed" | "inset" | "soft"> &
  Pick<SelectionHandleOwnProps, "kind"> &
  Pick<SelectionLabelOwnProps, "showTone" | "variant">;

function Sample({
  caption,
  zoom = 1,
  tint,
  dashed,
  inset,
  soft,
  kind,
  showTone,
  variant,
  tone,
  ...state
}: SampleProps & { caption: string; zoom?: number }) {
  return (
    <figure className="m-0 grid justify-items-center gap-3 p-3 pt-7">
      <div
        className="relative"
        style={{ width: 124 * zoom, height: 68 * zoom }}
      >
        <div
          aria-hidden
          className="absolute inset-0 grid grid-cols-[1fr_2fr] items-center gap-2 bg-surface-sunken p-3"
          style={{
            width: 124,
            height: 68,
            transform: `scale(${zoom})`,
            transformOrigin: "top left",
          }}
        >
          <div className="aspect-square rounded-full bg-line" />
          <div className="grid gap-1">
            <div className="h-2 rounded-full bg-line" />
            <div className="h-2 w-2/3 rounded-full bg-line" />
          </div>
        </div>
        <SelectionSurface
          {...state}
          tone={tone}
          tint={tint}
          className="absolute inset-0"
        >
          <SelectionOutline
            {...state}
            dashed={dashed}
            inset={inset}
            soft={soft}
            className="absolute inset-0"
          />
          {state.selected ||
          state.hovered ||
          state.focused ||
          state.dragging ||
          state.locked ? (
            <SelectionHandle
              {...state}
              kind={kind}
              aria-hidden
              className="absolute bottom-0 right-0 translate-x-1/2 translate-y-1/2"
            />
          ) : null}
          <div className="absolute bottom-full left-0 pb-1">
            <SelectionLabel {...state} variant={variant} showTone={showTone}>
              Profile card
            </SelectionLabel>
          </div>
        </SelectionSurface>
      </div>
      <figcaption className="text-sm text-fg-muted">{caption}</figcaption>
    </figure>
  );
}

const controls = propControls({
  ...selectionSurfaceProps,
  ...selectionOutlineProps,
  ...selectionHandleProps,
  ...selectionLabelProps,
});

const meta = {
  title: "Components/Canvas Selection",
  component: SelectionSurface,
  args: controls.args,
  argTypes: controls.argTypes,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
} satisfies Meta<SampleProps>;

export default meta;

type Story = StoryObj<SampleProps>;

export const Playground: Story = {
  args: { tone: "object", selected: true },
  render: (args) => <Sample {...args} caption="Canvas object" />,
};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {selectionSurfaceProps.tone.values.map((tone) => (
        <Sample key={tone} tone={tone} caption={tone} selected />
      ))}
    </div>
  ),
};

const states = [
  { caption: "Hovered", hovered: true, variant: "ghost" },
  { caption: "Selected", selected: true },
  { caption: "Keyboard focus", focused: true },
  {
    caption: "Dragging",
    dragging: true,
    kind: "rotate",
    tint: true,
    soft: true,
  },
  { caption: "Locked", locked: true, kind: "radius", inset: true },
] as const satisfies ReadonlyArray<SampleProps & { caption: string }>;

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {states.map((state) => (
        <Sample key={state.caption} {...state} />
      ))}
    </div>
  ),
};

export const Zoom: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-3">
      <Sample caption="100% zoom" tone="component" selected />
      <Sample caption="150% zoom" zoom={1.5} tone="component" selected />
    </div>
  ),
};

function SelectableObject() {
  const [selected, setSelected] = useState(false);
  return (
    <SelectionSurface
      nativeButton
      tone="component"
      selected={selected}
      aria-pressed={selected}
      onClick={() => setSelected((value) => !value)}
    >
      <SelectionLabel variant={selected ? "solid" : "ghost"}>
        Profile card
      </SelectionLabel>
    </SelectionSurface>
  );
}

export const KeyboardSelection: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      <SelectableObject />
      <Sample caption="Keyboard focus" tone="component" focused selected />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const object = canvas.getByRole("button", { name: "Profile card" });
    await userEvent.tab();
    await expect(object).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(object).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect(object).toHaveAttribute("aria-pressed", "false");
  },
};

export const NestedTones: Story = {
  render: () => (
    <SelectionSurface tone="instance" className="grid w-fit gap-3">
      <SelectionLabel>Instance</SelectionLabel>
      <SelectionSurface
        tone="object"
        className="ms-4 border-s border-line pl-3"
      >
        <SelectionLabel>Nested object</SelectionLabel>
      </SelectionSurface>
      <SelectionLabel>Instance sibling</SelectionLabel>
    </SelectionSurface>
  ),
};
