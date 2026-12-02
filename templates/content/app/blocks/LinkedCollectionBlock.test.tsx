// @vitest-environment happy-dom

import type { LinkedCollectionData } from "@shared/linked-collection-block";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LinkedDatabaseViews } from "@/components/editor/database/DatabaseView";

type ViewProps = {
  linkedViews: LinkedDatabaseViews;
  layerContainer?: HTMLElement | null;
};

type AddressUpdate = (current: URLSearchParams) => URLSearchParams;

const address = vi.hoisted(() => ({
  params: new URLSearchParams(),
  setSearchParams: vi.fn<(update: AddressUpdate, options?: object) => void>(),
}));
const views = vi.hoisted(() => ({ renders: [] as ViewProps[] }));

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
  useSearchParams: () => [address.params, address.setSearchParams],
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("./use-collection-source", () => ({
  useCollectionSource: () => ({
    document: {
      id: "collection-doc",
      title: "Tasks",
      database: { id: "db-1" },
    },
    unavailable: false,
  }),
}));

vi.mock("./InlineDatabaseBlock", () => ({
  InlineDatabaseUnavailable: () => <p>Unavailable</p>,
}));

vi.mock("@/components/editor/database/DatabaseView", () => ({
  DatabaseView: (props: ViewProps) => {
    views.renders.push(props);
    const open = props.linkedViews.onOpenFullScreen;
    return open ? (
      <button type="button" onClick={open}>
        Open full screen
      </button>
    ) : (
      <p>Full screen table</p>
    );
  },
}));

import { LinkedCollectionEdit } from "./LinkedCollectionBlock";

const data: LinkedCollectionData = {
  databaseId: "db-1",
  databaseDocumentId: "collection-doc",
  activeViewId: "urgent",
  views: [],
};

describe("LinkedCollectionEdit full screen", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    address.params = new URLSearchParams();
    address.setSearchParams.mockReset();
    views.renders = [];
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
  });

  async function show(onChange: (next: LinkedCollectionData) => void) {
    await act(async () => {
      root.render(
        <LinkedCollectionEdit
          data={data}
          blockId="tasks"
          ctx={{ documentId: "dashboard" } as never}
          onChange={onChange}
          editable
        />,
      );
      await vi.dynamicImportSettled();
    });
  }

  function fullScreenDialog() {
    return document.querySelector<HTMLElement>('[role="dialog"]');
  }

  async function press() {
    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent === "Open full screen",
    );
    await act(async () => {
      button?.click();
      await vi.dynamicImportSettled();
    });
  }

  it("opens on the press, before the address has changed", async () => {
    await show(vi.fn());
    await press();

    const dialog = fullScreenDialog();
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Full screen table");
    const update = address.setSearchParams.mock.lastCall?.[0];
    expect(update?.(new URLSearchParams("view=urgent")).toString()).toBe(
      "view=urgent&linkedView=tasks",
    );
  });

  it("draws the full screen once, inside the dialog", async () => {
    await show(vi.fn());
    await press();

    const fullScreenRenders = views.renders.filter(
      (props) => !props.linkedViews.onOpenFullScreen,
    );
    expect(fullScreenRenders).toHaveLength(1);
    expect(fullScreenRenders[0]?.layerContainer).toBe(fullScreenDialog());
  });

  it("follows the address once it has caught up, closing when Back drops it", async () => {
    const onChange = vi.fn();
    await show(onChange);
    await press();
    address.params = new URLSearchParams("linkedView=tasks");
    await show(onChange);
    expect(fullScreenDialog()).not.toBeNull();

    address.params = new URLSearchParams();
    await show(onChange);
    expect(fullScreenDialog()).toBeNull();
  });

  it("opens from the address alone, as a shared link does", async () => {
    address.params = new URLSearchParams("linkedView=tasks");
    await show(vi.fn());
    expect(fullScreenDialog()).not.toBeNull();
  });

  it("keeps the table still across the editor's new handlers, saving through the latest", async () => {
    const first = vi.fn();
    await show(first);
    const before = views.renders.length;

    const latest = vi.fn();
    await show(vi.fn());
    await show(latest);
    expect(views.renders).toHaveLength(before);

    views.renders[0]?.linkedViews.onViewConfigChange?.({
      activeViewId: "waiting",
      views: [],
      sorts: [],
      filters: [],
      columnWidths: {},
    });
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith({
      ...data,
      activeViewId: "waiting",
      views: [],
    });
  });
});
