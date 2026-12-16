import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconCheck, IconChevronRight } from "@tabler/icons-react";

import guide from "./menu-craft.docs.md?raw";

const check = (
  <span className="menu-item-leading">
    <IconCheck />
  </span>
);

function MenuPopupSample({ highlighted }: { highlighted: string }) {
  const hl = (name: string) =>
    name === highlighted ? { "data-highlighted": "" } : {};
  return (
    <div
      className="menu-popup"
      data-size="sm"
      data-variant="soft"
      data-color="gray"
      style={{ width: 200 }}
    >
      <div className="menu-group-label">Window</div>
      <div className="menu-item" {...hl("Minimize")}>
        Minimize
        <span className="menu-item-trailing">
          <span className="menu-shortcut">⌘M</span>
        </span>
      </div>
      <div className="menu-item" {...hl("Zoom")}>
        Zoom
      </div>
      <div className="menu-item" aria-disabled="true" data-disabled="">
        Fill
      </div>
      <div className="menu-separator" />
      <div className="menu-checkbox-item" {...hl("Show grid")}>
        {check}
        Show grid
        <span className="menu-item-trailing">
          <span className="menu-shortcut">⇧⌘G</span>
        </span>
      </div>
      <div className="menu-checkbox-item">
        <span className="menu-item-leading" />
        Snap to grid
      </div>
      <div className="menu-separator" />
      <div className="menu-submenu-trigger" {...hl("Export")}>
        Export
        <span className="menu-item-trailing">
          <IconChevronRight />
        </span>
      </div>
      <div className="menu-item" data-color="danger" {...hl("Delete")}>
        Delete
      </div>
    </div>
  );
}

function SelectPopupSample() {
  return (
    <div
      className="select-popup"
      data-size="sm"
      data-variant="soft"
      data-color="gray"
      style={{ width: 120 }}
    >
      {["PNG", "SVG", "PDF"].map((name) => (
        <div
          key={name}
          className="select-item"
          {...(name === "SVG" ? { "data-highlighted": "" } : {})}
        >
          {name === "PNG" ? (
            <span className="select-item-indicator">
              <IconCheck />
            </span>
          ) : null}
          {name}
        </div>
      ))}
    </div>
  );
}

function ComboboxPopupSample() {
  return (
    <div
      className="combobox-popup"
      data-size="sm"
      data-variant="soft"
      data-color="gray"
      style={{ width: 160, display: "block" }}
    >
      <div className="combobox-list" data-size="sm">
        <div className="combobox-item">Inter</div>
        <div className="combobox-item" data-highlighted="">
          Geist
        </div>
        <div className="combobox-separator" />
        <div className="combobox-item">Roboto</div>
      </div>
    </div>
  );
}

function Craft() {
  return (
    <div className="flex items-start gap-8 bg-[var(--surface-sunken,transparent)] p-8">
      <MenuPopupSample highlighted="Zoom" />
      <MenuPopupSample highlighted="Show grid" />
      <div className="flex flex-col gap-6">
        <SelectPopupSample />
        <ComboboxPopupSample />
      </div>
      <div
        className="menu-popup"
        data-size="sm"
        data-variant="soft"
        data-color="gray"
        style={{ width: 120 }}
      >
        <div className="menu-item">PDF</div>
        <div className="menu-item" data-highlighted="">
          PNG
        </div>
        <div className="menu-item">SVG</div>
      </div>
    </div>
  );
}

const meta = {
  title: "Components/Menu/Craft",
  parameters: {
    layout: "fullscreen",
    docs: { description: { component: guide } },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Compact: Story = { render: () => <Craft /> };
