// @vitest-environment happy-dom

import React, { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AGENT_PANEL_TABS_MIN_PANEL_WIDTH,
  AgentPanelThreadNav,
  fitAgentPanelTabs,
  resolveAgentPanelTabLayout,
  useElementInlineSize,
  type AgentPanelThreadItem,
} from "./AgentPanelThreadTabs.js";

const ITEMS: AgentPanelThreadItem[] = [
  { id: "a", label: "Quarterly plan", active: true, running: true },
  { id: "b", label: "Launch notes", active: false },
  { id: "c", label: "Bug triage", active: false },
];

let root: Root | undefined;
let container: HTMLDivElement | undefined;

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  constructor(readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  static fire() {
    for (const observer of FakeResizeObserver.instances) {
      observer.callback([], observer as unknown as ResizeObserver);
    }
  }
}

beforeEach(() => {
  FakeResizeObserver.instances = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.unstubAllGlobals();
});

function render(node: React.ReactNode) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(node));
}

function navProps() {
  return {
    items: ITEMS,
    onSelect: vi.fn(),
    onClose: vi.fn(),
    onNew: vi.fn(),
    newLabel: "New chat",
    closeLabel: "Close tab",
    tabListLabel: "Chat tabs",
  };
}

function openMenu(trigger: Element | null | undefined) {
  act(() => {
    trigger?.dispatchEvent(
      new MouseEvent("pointerdown", {
        bubbles: true,
        button: 0,
        cancelable: true,
      }),
    );
    (trigger as HTMLElement | null | undefined)?.click();
  });
}

const menuItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));

describe("resolveAgentPanelTabLayout", () => {
  it("switches to the thread switcher below 384px of panel width", () => {
    expect(AGENT_PANEL_TABS_MIN_PANEL_WIDTH).toBe(384);
    expect(resolveAgentPanelTabLayout(320)).toBe("switcher");
    expect(resolveAgentPanelTabLayout(383)).toBe("switcher");
    expect(resolveAgentPanelTabLayout(384)).toBe("tabs");
    expect(resolveAgentPanelTabLayout(600)).toBe("tabs");
  });

  it("keeps tabs while the panel has no layout width", () => {
    expect(resolveAgentPanelTabLayout(null)).toBe("tabs");
  });
});

describe("width-driven thread navigation", () => {
  function Harness(props: ReturnType<typeof navProps>) {
    const ref = useRef<HTMLDivElement>(null);
    const width = useElementInlineSize(ref);
    return (
      <div ref={ref} data-testid="panel">
        <AgentPanelThreadNav
          {...props}
          layout={resolveAgentPanelTabLayout(width)}
        />
      </div>
    );
  }

  it("follows the panel's own width, not the viewport", () => {
    let panelWidth = 600;
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetWidth",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.testid === "panel" ? panelWidth : 0;
      },
    });
    try {
      render(<Harness {...navProps()} />);
      expect(container?.querySelector('[role="tablist"]')).toBeTruthy();
      expect(
        container?.querySelector("[data-agent-thread-switcher]"),
      ).toBeNull();

      panelWidth = 360;
      act(() => FakeResizeObserver.fire());
      expect(container?.querySelector('[role="tablist"]')).toBeNull();
      expect(
        container?.querySelector("[data-agent-thread-switcher]")?.textContent,
      ).toContain("Quarterly plan");

      panelWidth = 440;
      act(() => FakeResizeObserver.fire());
      expect(container?.querySelectorAll('[role="tab"]')).toHaveLength(3);
    } finally {
      if (original) {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", original);
      }
    }
  });
});

describe("AgentPanelThreadSwitcher", () => {
  it("shows the current chat with its running dot and a chevron", () => {
    render(<AgentPanelThreadNav {...navProps()} layout="switcher" />);
    const trigger = container?.querySelector<HTMLElement>(
      "[data-agent-thread-switcher]",
    );
    expect(trigger?.querySelector(".truncate")?.textContent).toBe(
      "Quarterly plan",
    );
    expect(trigger?.querySelector(".animate-pulse")).toBeTruthy();
    expect(trigger?.getAttribute("aria-haspopup")).toBe("menu");
  });

  it("exposes the full active label as the switcher title and stays idle without a run", () => {
    const longLabel =
      "Quarterly planning, launch risks, and follow-up actions for the whole team";
    render(
      <AgentPanelThreadNav
        {...navProps()}
        items={[
          { id: "long", label: longLabel, active: true },
          { id: "b", label: "Short", active: false },
        ]}
        layout="switcher"
      />,
    );
    const trigger = container?.querySelector<HTMLElement>(
      "[data-agent-thread-switcher]",
    );
    expect(trigger?.getAttribute("title")).toBe(longLabel);
    expect(trigger?.querySelector(".animate-pulse")).toBeNull();
  });

  it("lists new chat first, then open chats with a check on the current one", () => {
    render(<AgentPanelThreadNav {...navProps()} layout="switcher" />);
    openMenu(container?.querySelector("[data-agent-thread-switcher]"));

    const items = menuItems();
    expect(items.map((item) => item.textContent)).toEqual([
      "New chat",
      "Quarterly plan",
      "Launch notes",
      "Bug triage",
    ]);
    expect(items[1]?.getAttribute("aria-current")).toBe("true");
    expect(items[1]?.querySelector("svg.tabler-icon-check")).toBeTruthy();
    expect(items[2]?.getAttribute("aria-current")).toBeNull();
  });

  it("switches and starts a new chat", () => {
    const props = navProps();
    render(<AgentPanelThreadNav {...props} layout="switcher" />);

    openMenu(container?.querySelector("[data-agent-thread-switcher]"));
    act(() => menuItems()[2]?.click());
    expect(props.onSelect).toHaveBeenCalledWith("b");

    openMenu(container?.querySelector("[data-agent-thread-switcher]"));
    act(() => menuItems()[0]?.click());
    expect(props.onNew).toHaveBeenCalledOnce();
    // oracle-change: the switcher menu rows no longer carry a close button or Delete handler, and the strip's overflow count and arrow-key checks moved to fitAgentPanelTabs and Base UI Tabs
  });
});

describe("AgentPanelThreadTabStrip", () => {
  it("exposes only tabs in the tablist and closes from Delete or the active tab's X", () => {
    const props = navProps();
    render(<AgentPanelThreadNav {...props} layout="tabs" />);
    const tablist = container?.querySelector<HTMLElement>('[role="tablist"]');
    const exposed = Array.from(
      tablist?.querySelectorAll<HTMLElement>("button, [role]") ?? [],
    ).filter((element) => !element.closest('[aria-hidden="true"]'));
    expect(exposed.map((element) => element.getAttribute("role"))).toEqual([
      "tab",
      "tab",
      "tab",
    ]);

    const tabs = exposed;
    expect(tabs[1]?.getAttribute("aria-keyshortcuts")).toBe("Delete Backspace");
    act(() => {
      tabs[1]?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
      );
    });
    expect(props.onClose).toHaveBeenCalledWith("b");

    const closes =
      tablist?.querySelectorAll<HTMLButtonElement>(".tabs-tab-close");
    expect(closes).toHaveLength(1);
    expect(closes?.[0]?.tabIndex).toBe(-1);
    act(() => closes?.[0]?.click());
    expect(props.onClose).toHaveBeenLastCalledWith("a");
    expect(props.onSelect).not.toHaveBeenCalled();

    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
  });

  it("exposes the full label as the tab title when the label truncates", () => {
    const longLabel =
      "Quarterly planning, launch risks, and follow-up actions for the whole team";
    render(
      <AgentPanelThreadNav
        {...navProps()}
        items={[{ id: "long", label: longLabel, active: true }, ...ITEMS]}
        layout="tabs"
      />,
    );
    const tab = container?.querySelector<HTMLElement>('[role="tab"]');
    expect(tab?.getAttribute("title")).toBe(longLabel);
  });

  it("caps each strip tab at 112px so the fit calculation never clips one", () => {
    render(<AgentPanelThreadNav {...navProps()} layout="tabs" />);
    const tabs = container?.querySelectorAll<HTMLElement>(
      "[data-agent-tab-item]",
    );
    expect(tabs).toHaveLength(3);
    for (const tab of tabs ?? []) {
      expect(tab.className).toContain("max-w-28");
    }
  });

  it("keeps whole tabs only, always including the active one", () => {
    const items = [
      { id: "a", label: "A", active: false },
      { id: "b", label: "B", active: false },
      { id: "c", label: "C", active: true },
    ];
    expect(fitAgentPanelTabs(items, null)).toEqual({
      visible: items,
      overflowing: false,
    });
    expect(fitAgentPanelTabs(items, 340).overflowing).toBe(false);
    const narrow = fitAgentPanelTabs(items, 290);
    expect(narrow.overflowing).toBe(true);
    expect(narrow.visible.map((item) => item.id)).toEqual(["a", "c"]);
    const tiny = fitAgentPanelTabs(items, 100);
    expect(tiny.visible.map((item) => item.id)).toEqual(["c"]);
  });

  it("moves tabs that do not fit into a labelled chats menu", () => {
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetWidth",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get: () => 250,
    });
    try {
      const props = navProps();
      render(<AgentPanelThreadNav {...props} layout="tabs" />);
      expect(container?.querySelectorAll('[role="tab"]')).toHaveLength(1);
      const more = container?.querySelector<HTMLElement>(
        "[data-agent-tabs-more]",
      );
      expect(more?.getAttribute("aria-label")).toBe("Open chats");

      openMenu(more);
      expect(menuItems().map((item) => item.textContent)).toEqual([
        "New chat",
        "Quarterly plan",
        "Launch notes",
        "Bug triage",
      ]);
      act(() => menuItems()[3]?.click());
      expect(props.onSelect).toHaveBeenCalledWith("c");
    } finally {
      if (original) {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", original);
      }
    }
  });

  it("does not show the overflow menu when every tab fits", () => {
    render(<AgentPanelThreadNav {...navProps()} layout="tabs" />);
    expect(container?.querySelector("[data-agent-tabs-more]")).toBeNull();
  });
});
