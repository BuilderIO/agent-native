// @vitest-environment happy-dom

import type { DocumentProperty } from "@shared/api";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  byLabel,
  click,
  focus,
  nextFrame,
  press,
  renderUi,
} from "@/test-utils/render-ui";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}(${Object.values(options).join(", ")})` : key,
  useIconPickerLabels: () => ({}),
}));

vi.mock("@/hooks/use-document-properties", async (importOriginal) => {
  const mutation = () => ({
    mutateAsync: async () => ({}),
    isPending: false,
  });
  return {
    ...(await importOriginal<
      typeof import("@/hooks/use-document-properties")
    >()),
    useSetDocumentProperty: mutation,
    useConfigureDocumentProperty: mutation,
    useDuplicateDocumentProperty: mutation,
    useDeleteDocumentProperty: mutation,
    useDocumentProperties: () => ({ data: undefined }),
  };
});

import { useViewChangeAfterPaint } from "./database/after-next-paint";
import type { DatabaseFilter, DatabaseSort } from "./database/types";
import { PropertyManagementPopover, TYPE_ICONS } from "./DocumentProperties";

type ActEnvironment = { IS_REACT_ACT_ENVIRONMENT?: boolean };
type View = { id: string; sorts: DatabaseSort[]; filters: DatabaseFilter[] };

const effort: DocumentProperty = {
  definition: {
    id: "effort",
    databaseId: "database",
    name: "Effort",
    type: "number",
    visibility: "always_show",
    options: {},
    position: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  value: null,
  editable: true,
};

function menuItems() {
  return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
}

function menuItem(text: string) {
  const match = menuItems().find(
    (candidate) => candidate.textContent.trim() === text,
  );
  if (!match) throw new Error(`No menu item "${text}"`);
  return match;
}

function shown() {
  return document.querySelector("output")?.textContent ?? null;
}

function Header({ initialSorts = [] }: { initialSorts?: DatabaseSort[] }) {
  const [view, setView] = useState<View>({
    id: "view",
    sorts: initialSorts,
    filters: [],
  });
  const changeView = useViewChangeAfterPaint<View>(view.id, setView);
  return (
    <>
      <output>
        {[
          ...view.sorts.map((sort) => `${sort.key} ${sort.direction}`),
          ...view.filters.map((filter) => `${filter.key} ${filter.operator}`),
        ].join(", ")}
      </output>
      <PropertyManagementPopover
        property={effort}
        documentId="document"
        databaseId="database"
        icon={TYPE_ICONS.number}
        sorts={view.sorts}
        filters={view.filters}
        onSortsChange={(change) =>
          changeView((current) => ({
            ...current,
            sorts: change(current.sorts),
          }))
        }
        onFiltersChange={(change) =>
          changeView((current) => ({
            ...current,
            filters: change(current.filters),
          }))
        }
      />
    </>
  );
}

async function openSubmenu(name: string) {
  await click(byLabel("editor.properties.propertyMenuFor(Effort)"));
  await nextFrame();
  const trigger = menuItem(name);
  await focus(trigger);
  await press(trigger, "ArrowRight");
  await nextFrame();
}

async function choose(
  item: HTMLElement,
  menuShowsChoice: () => boolean,
  result: string,
) {
  const environment = globalThis as ActEnvironment;
  environment.IS_REACT_ACT_ENVIRONMENT = false;
  const before = shown();
  const order: string[] = [];
  const observer = new MutationObserver(() => {
    const menuChanged =
      !order.some((step) => step.startsWith("menu")) && menuShowsChoice();
    const tableChanged =
      !order.some((step) => step.includes("table")) && shown() !== before;
    if (menuChanged && tableChanged) order.push("menu and table changed");
    else if (menuChanged) order.push("menu changed");
    else if (tableChanged) order.push("table changed");
  });
  observer.observe(document.body, {
    attributes: true,
    childList: true,
    subtree: true,
    characterData: true,
  });
  try {
    item.click();
    expect(shown()).toBe(before);
    await vi.waitFor(() => expect(shown()).toBe(result));
    await vi.waitFor(() => expect(menuShowsChoice()).toBe(true));
    return order;
  } finally {
    observer.disconnect();
    environment.IS_REACT_ACT_ENVIRONMENT = true;
  }
}

describe("editable column menu", () => {
  it("checks the sort in the menu before it sorts the table", async () => {
    renderUi(<Header />);
    await openSubmenu("database.sort");

    const order = await choose(
      menuItem("High → low"),
      () => !!menuItem("High → low").querySelector("svg"),
      "effort desc",
    );

    expect(order).toEqual(["menu changed", "table changed"]);
  });

  it("ends on the second of two sorts picked within a frame", async () => {
    renderUi(<Header />);
    await openSubmenu("database.sort");
    const environment = globalThis as ActEnvironment;
    environment.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      menuItem("Low → high").click();
      menuItem("High → low").click();
      await vi.waitFor(() => {
        expect(shown()).toBe("effort desc");
        expect(menuItem("Low → high").querySelector("svg")).toBeNull();
        expect(menuItem("High → low").querySelector("svg")).not.toBeNull();
      });
    } finally {
      environment.IS_REACT_ACT_ENVIRONMENT = true;
    }
  });

  it("offers to clear the filter before it filters the table", async () => {
    renderUi(<Header />);
    await openSubmenu("database.filter");

    const order = await choose(
      menuItem("Filter not empty"),
      () =>
        menuItems().some(
          (item) =>
            item.textContent.trim() === "editor.properties.clearFilters(1)",
        ),
      "effort is_not_empty",
    );

    expect(order).toEqual(["menu changed", "table changed"]);
  });

  it("drops the cleared sort from the menu before it unsorts the table", async () => {
    renderUi(
      <Header
        initialSorts={[{ key: "effort", label: "Effort", direction: "asc" }]}
      />,
    );
    await openSubmenu("database.sort");

    const order = await choose(
      menuItem("database.clearSort"),
      () =>
        !menuItems().some(
          (item) => item.textContent.trim() === "database.clearSort",
        ),
      "",
    );

    expect(order).toEqual(["menu changed", "table changed"]);
  });
});

describe("column icon picker", () => {
  function iconSearch() {
    return document.querySelector('[aria-label="editor.emojiFilter"]');
  }

  it("opens from Edit field each time, and closes with Escape", async () => {
    renderUi(<Header />);
    expect(iconSearch()).toBeNull();

    for (const attempt of ["first", "second"]) {
      await click(byLabel("editor.properties.propertyMenuFor(Effort)"));
      await nextFrame();
      await click(menuItem("editor.properties.editField"));
      await nextFrame();
      await click(byLabel("editor.emojiChangeIcon"));
      await nextFrame();
      expect(iconSearch(), `${attempt} open`).not.toBeNull();

      await press(iconSearch() ?? document.body, "Escape");
      await nextFrame();
      expect(iconSearch(), `${attempt} close`).toBeNull();
    }
  });
});
