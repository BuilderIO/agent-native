import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconArchive, IconDots, IconStar } from "@tabler/icons-react";
import { expect, waitFor, within } from "storybook/test";

import { Button, IconButton } from "../../../src/ui/base-ui/button.js";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "../../../src/ui/base-ui/menu.js";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderTitle,
} from "../../../src/ui/base-ui/page-header.js";
import { Toolbar, ToolbarButton } from "../../../src/ui/base-ui/toolbar.js";
import guide from "./page-header.docs.md?raw";

const meta = {
  title: "Patterns/Page Header",
  component: PageHeader,
  parameters: {
    docs: { description: { component: guide } },
    layout: "fullscreen",
  },
} satisfies Meta;

export default meta;

/** A title, then actions at the end: a toolbar of icon buttons and a primary action. */
export const States: StoryObj = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "More inbox actions" });
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(trigger);
    for (const name of ["Archive", "Star"]) {
      await waitFor(() =>
        expect(page.getByRole("menuitem", { name })).toBeVisible(),
      );
    }
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
  render: () => (
    <div className="grid gap-5">
      <section aria-label="Full-width header">
        <PageHeader>
          <PageHeaderTitle render={<h2 />}>Inbox</PageHeaderTitle>
          <PageHeaderActions>
            <Toolbar aria-label="Inbox actions">
              <ToolbarButton aria-label="Archive">
                <IconArchive />
              </ToolbarButton>
              <ToolbarButton aria-label="Star">
                <IconStar />
              </ToolbarButton>
            </Toolbar>
            <Button size="sm">Compose</Button>
          </PageHeaderActions>
        </PageHeader>
      </section>
      <section aria-label="Narrow header" className="w-64 max-w-full">
        <PageHeader>
          <PageHeaderTitle render={<h2 />}>Inbox</PageHeaderTitle>
          <PageHeaderActions>
            <Menu>
              <MenuTrigger
                render={
                  <IconButton
                    aria-label="More inbox actions"
                    variant="ghost"
                    color="gray"
                    size="sm"
                  />
                }
              >
                <IconDots />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuItem>
                  <IconArchive />
                  Archive
                </MenuItem>
                <MenuItem>
                  <IconStar />
                  Star
                </MenuItem>
              </MenuPopup>
            </Menu>
            <Button size="sm">Compose</Button>
          </PageHeaderActions>
        </PageHeader>
      </section>
    </div>
  ),
};
