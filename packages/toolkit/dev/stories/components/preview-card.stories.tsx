import {
  type PreviewCardPopupOwnProps,
  previewCardPopupProps,
} from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";

import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardPopup,
  PreviewCardTrigger,
} from "../../../src/ui/base-ui/preview-card.js";
import { propControls } from "../prop-controls.js";
import guide from "./preview-card.docs.md?raw";

type PreviewCardProps = PreviewCardPopupOwnProps;

const controls = propControls(previewCardPopupProps);

function Card({
  container,
  ...props
}: PreviewCardProps & { container: HTMLElement | null }) {
  return (
    <PreviewCard defaultOpen>
      <PreviewCardTrigger
        delay={0}
        href="./?path=/docs/components-navigation-menu--docs"
        target="_top"
        className="text-fg-brand underline"
      >
        Navigation menu
      </PreviewCardTrigger>
      <PreviewCardPopup {...props} container={container}>
        <PreviewCardArrow />
        <div className="grid gap-3">
          <div className="text-sm font-medium">Navigation menu</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt className="text-fg-muted">Library</dt>
            <dd>Editor controls</dd>
            <dt className="text-fg-muted">Owner</dt>
            <dd>Design systems</dd>
            <dt className="text-fg-muted">Includes</dt>
            <dd>Links, groups and badges</dd>
          </dl>
        </div>
      </PreviewCardPopup>
    </PreviewCard>
  );
}

function Parts(props: PreviewCardProps) {
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  return (
    <div className="flex flex-col items-start gap-6 p-10 pb-48">
      <Card {...props} container={container} />
      <div ref={setContainer} />
    </div>
  );
}

const meta = {
  title: "Components/Preview Card",
  component: PreviewCardPopup,
  parameters: {
    docs: { description: { component: guide } },
    layout: "fullscreen",
  },
  args: controls.args,
  argTypes: controls.argTypes,
} satisfies Meta<PreviewCardProps>;

export default meta;

type Story = StoryObj<PreviewCardProps>;

/** The card, open, with the props from the controls. */
export const Playground: Story = {
  render: (args) => <Parts {...args} />,
};
