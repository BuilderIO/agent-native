import {
  COLORS,
  type MenuPopupOwnProps,
  menuPopupProps,
  propAttributes,
} from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconCopy,
  IconDownload,
  IconPencil,
  IconShare,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";
import { expect, waitFor, within } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import {
  Menu,
  MenuCheckboxItem,
  MenuPopup,
  MenuGroup,
  MenuItem,
  MenuLinkItem,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuRoot,
  MenuSubmenuPopup,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "../../../src/ui/base-ui/menu.js";
import {
  Select,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "../../../src/ui/base-ui/select.js";
import { ThemeProvider } from "../../../src/ui/base-ui/theme-provider.js";
import { propControls } from "../prop-controls.js";
import guide from "./menu.docs.md?raw";

type MenuProps = MenuPopupOwnProps;

const controls = propControls(menuPopupProps);

const trigger = <Button variant="surface" color="gray" />;

function MenuSample({ pinned, ...props }: MenuProps & { pinned: boolean }) {
  const [checked, setChecked] = React.useState(true);
  const [sort, setSort] = React.useState("name");
  const root = pinned ? { open: true, modal: false } : {};
  const sub = pinned ? { open: true } : {};

  return (
    <Menu {...root}>
      <MenuTrigger render={trigger}>Open menu</MenuTrigger>
      <MenuPopup {...props} align="start" className="w-56">
        <MenuGroupLabel>Document</MenuGroupLabel>
        <MenuItem>Rename</MenuItem>
        <MenuItem
          leading={<IconCopy />}
          trailing={<MenuShortcut>⌘D</MenuShortcut>}
        >
          Duplicate
        </MenuItem>
        <MenuItem disabled leading={<IconPencil />}>
          Locked
        </MenuItem>
        <MenuSeparator />
        <MenuCheckboxItem
          checked={checked}
          onCheckedChange={setChecked}
          closeOnClick={false}
        >
          Show grid
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={false} closeOnClick={false}>
          Snap to grid
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuRadioGroup value={sort} onValueChange={setSort}>
          <MenuRadioItem value="name" closeOnClick={false}>
            Name
          </MenuRadioItem>
          <MenuRadioItem value="date" closeOnClick={false}>
            Date
          </MenuRadioItem>
          <MenuRadioItem value="size" indicator="check" closeOnClick={false}>
            Size
          </MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuSubmenuRoot {...sub}>
          <MenuSubmenuTrigger leading={<IconDownload />}>
            Export
          </MenuSubmenuTrigger>
          <MenuSubmenuPopup>
            <MenuItem>PDF</MenuItem>
            <MenuItem>PNG</MenuItem>
          </MenuSubmenuPopup>
        </MenuSubmenuRoot>
        <MenuItem color="danger" leading={<IconTrash />}>
          Move to trash
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}

function SomeIconsSample() {
  return (
    <Menu open modal={false}>
      <MenuTrigger render={trigger}>Open menu</MenuTrigger>
      <MenuPopup align="start" className="w-56">
        <MenuGroup>
          <MenuGroupLabel>Share</MenuGroupLabel>
          <MenuItem
            leading={<IconShare />}
            trailing={<MenuShortcut>⌘⇧S</MenuShortcut>}
          >
            Share link
          </MenuItem>
          <MenuItem>Copy link</MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuGroup>
          <MenuGroupLabel>Manage</MenuGroupLabel>
          <MenuItem leading={<IconPencil />}>Rename</MenuItem>
          <MenuItem>Archive</MenuItem>
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>More</MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <MenuItem>Move</MenuItem>
              <MenuItem>History</MenuItem>
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
          <MenuItem color="danger" leading={<IconTrash />}>
            Delete
          </MenuItem>
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}

function TextOnlySample() {
  return (
    <Menu open modal={false}>
      <MenuTrigger render={trigger}>Open menu</MenuTrigger>
      <MenuPopup align="start" className="w-56">
        <MenuGroupLabel>Document</MenuGroupLabel>
        <MenuItem trailing={<MenuShortcut>⌘R</MenuShortcut>}>Rename</MenuItem>
        <MenuItem>Archive</MenuItem>
        <MenuSeparator />
        <MenuItem color="danger">Delete</MenuItem>
      </MenuPopup>
    </Menu>
  );
}

function HighlightSample(props: MenuProps) {
  return (
    <div className="menu-popup w-40" {...propAttributes(menuPopupProps, props)}>
      <div className="menu-item">Rename</div>
      <div className="menu-item" data-highlighted="">
        Duplicate
        <span className="menu-item-trailing">
          <span className="menu-shortcut">⌘D</span>
        </span>
      </div>
      <div className="menu-item" data-color="danger">
        Delete
      </div>
      <div className="menu-item" data-color="danger" data-highlighted="">
        Delete forever
      </div>
    </div>
  );
}

const meta = {
  title: "Components/Menu",
  component: Menu,
  parameters: {
    docs: { description: { component: guide } },
    layout: "fullscreen",
  },
  args: controls.args,
  argTypes: controls.argTypes,
} satisfies Omit<Meta<MenuProps>, "component"> & {
  component: typeof Menu;
};

export default meta;

type Story = StoryObj<MenuProps>;

/** The menu with the props from the controls, open with its submenu. */
export const Playground: Story = {
  render: (args) => (
    <div className="h-[560px] p-8">
      <MenuSample pinned {...args} />
    </div>
  ),
};

/** The highlighted row in each variant and color, then in high contrast. */
export const Variants: Story = {
  render: () => (
    <div className="grid gap-6 p-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,30rem),1fr))]">
      {[false, true].map((highContrast) =>
        menuPopupProps.variant.values.map((variant) => (
          <div
            key={`${variant}-${String(highContrast)}`}
            className="flex flex-wrap items-start gap-2"
          >
            {COLORS.map((color) => (
              <HighlightSample
                key={color}
                variant={variant}
                color={color}
                highContrast={highContrast}
              />
            ))}
            <span className="order-first w-full text-xs text-fg-muted">
              {variant}
              {highContrast ? ", high contrast" : ""}
            </span>
          </div>
        )),
      )}
    </div>
  ),
};

/** Every row kind, open, with its submenu: disabled, checks, radios, danger. */
export const States: Story = {
  render: () => (
    <div className="h-[560px] p-8">
      <MenuSample pinned />
    </div>
  ),
};

const COMPACT_ROWS = ["Move", "Hand tool", "Scale"];

function CompactSelect() {
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  return (
    <div className="flex w-48 flex-col gap-1">
      <span className="text-xs text-fg-muted">Select, size sm</span>
      <Select
        aria-label="Tool"
        size="sm"
        defaultValue="Move"
        open
        onOpenChange={() => {}}
        modal={false}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        {container ? (
          <SelectPopup container={container} finalFocus={false}>
            <SelectGroup>
              <SelectGroupLabel>Tools</SelectGroupLabel>
              {COMPACT_ROWS.map((row) => (
                <SelectItem key={row} value={row}>
                  {row}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectItem value="Other" disabled>
              Other
            </SelectItem>
          </SelectPopup>
        ) : null}
      </Select>
      <div ref={setContainer} className="h-44" />
    </div>
  );
}

function CompactMenu() {
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  return (
    <div className="flex w-48 flex-col gap-1">
      <span className="text-xs text-fg-muted">Menu, size sm</span>
      <Menu open modal={false} onOpenChange={() => {}}>
        <MenuTrigger render={trigger}>Tool</MenuTrigger>
        {container ? (
          <MenuPopup size="sm" container={container} finalFocus={false}>
            <MenuGroupLabel>Tools</MenuGroupLabel>
            {COMPACT_ROWS.map((row) => (
              <MenuItem key={row}>{row}</MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem disabled>Other</MenuItem>
          </MenuPopup>
        ) : null}
      </Menu>
      <div ref={setContainer} className="h-44" />
    </div>
  );
}

/** A compact menu and a compact select share one list definition: same row height, padding, type and separators. */
export const Compact: Story = {
  render: () => (
    <div className="flex gap-8 p-8">
      <CompactSelect />
      <CompactMenu />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(async () => {
      const rows = canvasElement.ownerDocument.querySelectorAll(
        ".menu-popup[data-size='sm'] .menu-item, .select-popup[data-size='sm'] .select-item",
      );
      await expect(rows.length).toBeGreaterThan(5);
      for (const row of rows)
        await expect(row.getBoundingClientRect().height).toBe(24);
    });
  },
};

/** A compact menu taller than its space scrolls, and fades the clipped edge. */
export const Overflow: Story = {
  render: () => (
    <div className="flex h-72 items-start p-8">
      <Menu open modal={false} onOpenChange={() => {}}>
        <MenuTrigger render={trigger}>Blend mode</MenuTrigger>
        <MenuPopup
          size="sm"
          finalFocus={false}
          style={
            { "--menu-compact-max-height": "12rem" } as React.CSSProperties
          }
        >
          {[
            "Normal",
            "Darken",
            "Multiply",
            "Color burn",
            "Lighten",
            "Screen",
            "Color dodge",
            "Overlay",
            "Soft light",
            "Hard light",
            "Difference",
            "Exclusion",
            "Hue",
            "Saturation",
            "Color",
            "Luminosity",
          ].map((mode) => (
            <MenuItem key={mode}>{mode}</MenuItem>
          ))}
        </MenuPopup>
      </Menu>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(async () => {
      const popup = canvasElement.ownerDocument.querySelector(
        ".menu-popup[data-size='sm']",
      );
      await expect(popup?.hasAttribute("data-overflow-end")).toBe(true);
      await expect(popup?.hasAttribute("data-overflow-start")).toBe(false);
    });
    canvasElement.ownerDocument
      .querySelector<HTMLElement>(
        ".menu-popup[data-size='sm'] [role='menuitem']",
      )
      ?.focus();
  },
};

/** Icons on some rows: the menu reserves the column for the rest. */
export const SomeIcons: Story = {
  render: () => (
    <div className="h-[400px] p-8">
      <SomeIconsSample />
    </div>
  ),
};

/** No icon, check or dot anywhere: no leading column is reserved. */
export const TextOnly: Story = {
  render: () => (
    <div className="h-[280px] p-8">
      <TextOnlySample />
    </div>
  ),
};

/** The menu as a user meets it: closed until the trigger is pressed. */
export const Interactive: Story = {
  render: (args) => (
    <div className="p-8">
      <MenuSample pinned={false} {...args} />
    </div>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Open menu" });
    const page = within(canvasElement.ownerDocument.body);
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const first = await page.findByRole("menuitem", { name: "Rename" });
    await waitFor(() => expect(first).toHaveFocus());
    await userEvent.keyboard("{End}");
    await waitFor(() =>
      expect(
        page.getByRole("menuitem", { name: "Move to trash" }),
      ).toHaveFocus(),
    );
    await userEvent.keyboard("{ArrowUp}");
    const submenu = page.getByRole("menuitem", { name: "Export" });
    await waitFor(() => expect(submenu).toHaveFocus());
    const rtl = getComputedStyle(trigger).direction === "rtl";
    await expect(getComputedStyle(submenu).direction).toBe(rtl ? "rtl" : "ltr");
    await userEvent.keyboard(rtl ? "{ArrowLeft}" : "{ArrowRight}");
    const pdf = await page.findByRole("menuitem", { name: "PDF" });
    await waitFor(() => expect(pdf).toHaveFocus());
    await expect(getComputedStyle(pdf).direction).toBe(rtl ? "rtl" : "ltr");
    await userEvent.keyboard(rtl ? "{ArrowRight}" : "{ArrowLeft}");
    await waitFor(() => expect(submenu).toHaveFocus());
    await waitFor(() => expect(pdf).not.toBeInTheDocument());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(page.getByRole("menu")).toBeVisible());
  },
};

export const RightToLeft: Story = {
  render: (args) => (
    <ThemeProvider dir="rtl" className="p-8">
      <MenuSample pinned={false} {...args} />
    </ThemeProvider>
  ),
  play: Interactive.play,
};

export const TabFromSubmenu: Story = {
  render: () => (
    <div className="flex gap-2 p-8">
      <MenuSample pinned={false} />
      <Button>Save document</Button>
    </div>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Open menu" });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const submenu = await page.findByRole("menuitem", { name: "Export" });
    submenu.focus();
    await userEvent.keyboard("{ArrowRight}");
    const pdf = await page.findByRole("menuitem", { name: "PDF" });
    await waitFor(() => expect(pdf).toHaveFocus());
    await userEvent.tab();
    await waitFor(() =>
      expect(
        canvas.getByRole("button", { name: "Save document" }),
      ).toHaveFocus(),
    );
    await waitFor(() => expect(page.queryByRole("menu")).toBeNull());
    await userEvent.click(trigger);
    await waitFor(() =>
      expect(page.getByRole("menuitem", { name: "Export" })).toBeVisible(),
    );
  },
};

export const Links: Story = {
  render: (args) => (
    <Menu>
      <MenuTrigger render={trigger}>Component guides</MenuTrigger>
      <MenuPopup {...args}>
        <MenuLinkItem
          href="./?path=/docs/components-button--docs"
          target="_top"
          closeOnClick
        >
          Button
        </MenuLinkItem>
        <MenuLinkItem
          href="./?path=/docs/components-dialog--docs"
          target="_top"
          closeOnClick
        >
          Dialog
        </MenuLinkItem>
      </MenuPopup>
    </Menu>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Component guides" });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const button = await page.findByRole("menuitem", { name: "Button" });
    await waitFor(() => expect(button).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    const dialog = page.getByRole("menuitem", { name: "Dialog" });
    await waitFor(() => expect(dialog).toHaveFocus());
    await expect(dialog).toHaveAttribute(
      "href",
      "./?path=/docs/components-dialog--docs",
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(page.getByRole("menu")).toBeVisible());
  },
};
