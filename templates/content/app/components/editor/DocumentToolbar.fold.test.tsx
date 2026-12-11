// @vitest-environment happy-dom

import { appPath } from "@agent-native/core/client/api-path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement, type ComponentProps, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarTriggerContext } from "@/components/layout/sidebar-trigger";
import { TooltipProvider } from "@/components/ui/tooltip";

const mocks = vi.hoisted(() => ({
  copy: vi.fn<(text: string) => Promise<boolean>>(),
  utilityPanelChange: vi.fn(),
  suggestingChange: vi.fn(),
}));

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: mocks.copy,
}));
vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  trackEvent: vi.fn(),
}));
vi.mock("@agent-native/core/client/mcp-app-host", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/mcp-app-host")
  >()),
  useIsMcpAppWidgetEmbed: () => false,
  useIsMcpDirectoryWidgetReadOnlyEmbed: () => false,
  useIsMcpDirectoryWidgetWriteEmbed: () => false,
}));
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, options?: { count?: number }) =>
    options?.count === undefined ? key : `${key}:${options.count}`,
}));
vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sonner")>()),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@agent-native/toolkit/app/sharing", () => ({
  ShareButton: (props: {
    defaultOpen?: boolean;
    hideTrigger?: boolean;
    onOpenChange?: (open: boolean) => void;
  }) =>
    createElement(
      "div",
      {
        "data-share-open": String(props.defaultOpen),
        "data-share-trigger-hidden": String(props.hideTrigger),
      },
      props.defaultOpen
        ? createElement(
            "button",
            {
              type: "button",
              "data-share-close": "",
              onClick: () => props.onOpenChange?.(false),
            },
            "Close sharing",
          )
        : null,
    ),
}));

import { DocumentToolbar, toolbarFoldLevel } from "./DocumentToolbar";

describe("toolbarFoldLevel", () => {
  it("folds one step at each room for the controls", () => {
    expect(
      [440, 439, 400, 399, 340, 339, 300, 299].map((width) =>
        toolbarFoldLevel(width, 0, 1280),
      ),
    ).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });

  it("leaves the controls what the trigger and breadcrumb do not keep", () => {
    // A preview keeps only padding; a page keeps the trigger and the
    // breadcrumb, and a nested page its "…" too.
    expect(toolbarFoldLevel(600, 32, 1280)).toBe(0);
    expect(toolbarFoldLevel(600, 192, 1280)).toBe(1);
    expect(toolbarFoldLevel(600, 236, 1280)).toBe(2);
  });

  it("draws a phone's bar in any window under 600 px", () => {
    expect(toolbarFoldLevel(599, 0, 599)).toBe(5);
    expect(toolbarFoldLevel(600, 0, 600)).toBe(0);
  });
});

describe("DocumentToolbar at narrow widths", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  async function renderToolbar(
    width: number,
    props: Partial<ComponentProps<typeof DocumentToolbar>> = {},
    sidebarTrigger: ReactNode = null,
  ) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ width, height: 48 }),
    );
    // A mounted toolbar measures again on resize.
    await act(async () => window.dispatchEvent(new Event("resize")));
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(
                SidebarTriggerContext.Provider,
                { value: sidebarTrigger },
                createElement(DocumentToolbar, {
                  documentId: "fold-fixture",
                  utilityPanel: null,
                  onUtilityPanelChange: mocks.utilityPanelChange,
                  onSuggestingChange: mocks.suggestingChange,
                  ...props,
                }),
              ),
            ),
          ),
        ),
      ),
    );
  }

  function toolbarButton(label: string) {
    return container.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`,
    );
  }

  function shareTrigger() {
    return Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("editor.toolbar.share"),
    );
  }

  async function openPageActions() {
    const trigger = toolbarButton("editor.toolbar.morePageActions");
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerType: "mouse",
        }),
      );
    });
    return Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
  }

  function pageActionGroups() {
    const groups: (string | undefined)[][] = [[]];
    document.body
      .querySelectorAll<HTMLElement>(
        '[role="menu"] [role^="menuitem"], [role="menu"] [role="separator"]',
      )
      .forEach((row) => {
        if (row.getAttribute("role") === "separator") groups.push([]);
        else groups.at(-1)?.push(row.textContent?.trim());
      });
    return groups;
  }

  function menuItem(items: HTMLElement[], label: string) {
    return items.find((item) => item.textContent?.includes(label));
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  // Without a trigger, a top-level page keeps 140px: padding, the page title
  // and a gap.
  it("keeps Discussion and Suggesting in the toolbar while it has room", async () => {
    await renderToolbar(800, { suggesting: true });

    expect(toolbarButton("comments.discussion")).not.toBeNull();
    expect(toolbarButton("editor.toolbar.stopSuggesting")).not.toBeNull();
    expect(shareTrigger()).toBeDefined();
    const items = await openPageActions();
    expect(menuItem(items, "comments.discussion")).toBeUndefined();
    expect(menuItem(items, "editor.toolbar.copyPageLink")).toBeUndefined();
  });

  it("keeps inline Stop suggesting as the Escape focus target while page actions are visible", async () => {
    const escapeTarget = { current: null as HTMLButtonElement | null };
    await renderToolbar(560, {
      suggesting: true,
      editorEscapeTargetRef: escapeTarget,
    });

    expect(toolbarButton("editor.toolbar.stopSuggesting")).not.toBeNull();
    expect(escapeTarget.current).toBe(
      toolbarButton("editor.toolbar.stopSuggesting"),
    );
    expect(toolbarButton("editor.toolbar.morePageActions")).not.toBeNull();
  });

  it("badges Discussion with the Page's open comment count", async () => {
    const discussion = () =>
      container.querySelector<HTMLButtonElement>(
        "[data-comments-history-trigger]",
      );

    await renderToolbar(800, { openCommentCount: 3 });
    expect(discussion()?.getAttribute("aria-label")).toBe(
      "comments.discussionOpenCount:3",
    );
    expect(discussion()?.getAttribute("data-open-comment-count")).toBe("3");
    expect(discussion()?.textContent).toBe("3");

    await renderToolbar(800, { openCommentCount: 120 });
    expect(discussion()?.getAttribute("aria-label")).toBe(
      "comments.discussionOpenCount:120",
    );
    expect(discussion()?.textContent).toBe("99+");

    await renderToolbar(800, { openCommentCount: 0 });
    expect(discussion()?.getAttribute("aria-label")).toBe(
      "comments.discussion",
    );
    expect(discussion()?.hasAttribute("data-open-comment-count")).toBe(false);
    expect(discussion()?.textContent).toBe("");
  });

  it("moves Stop suggesting into page actions and keeps Discussion", async () => {
    const escapeTarget = { current: null as HTMLButtonElement | null };
    await renderToolbar(400, {
      suggesting: true,
      editorEscapeTargetRef: escapeTarget,
    });

    expect(toolbarButton("editor.toolbar.stopSuggesting")).toBeNull();
    expect(toolbarButton("comments.discussion")).not.toBeNull();
    expect(escapeTarget.current).toBe(
      toolbarButton("editor.toolbar.morePageActions"),
    );

    const items = await openPageActions();
    expect(menuItem(items, "comments.discussion")).toBeUndefined();
    await act(async () =>
      menuItem(items, "editor.toolbar.stopSuggesting")!.click(),
    );
    expect(mocks.suggestingChange).toHaveBeenCalledWith(false);
  });

  it("orders the bar: the tabs, a hairline, Share, then page actions last", async () => {
    await renderToolbar(1000, { showAgentTab: true });

    const controls = Array.from(
      container.querySelectorAll<HTMLElement>(
        "[data-document-panel-tab], [data-document-toolbar-divider], button",
      ),
    );
    const at = (element: Element | null | undefined) =>
      controls.indexOf(element as HTMLElement);
    const agent = toolbarButton("navigation.agent");
    const discussion = toolbarButton("comments.discussion");
    const info = toolbarButton("editor.toolbar.info");
    const divider = container.querySelector("[data-document-toolbar-divider]");
    const actions = toolbarButton("editor.toolbar.morePageActions");

    expect(at(agent)).toBeLessThan(at(discussion));
    expect(at(discussion)).toBeLessThan(at(info));
    expect(at(info)).toBeLessThan(at(divider));
    expect(at(divider)).toBeLessThan(at(shareTrigger()));
    expect(at(shareTrigger())).toBeLessThan(at(actions));
    expect(controls[controls.length - 1]).toBe(actions);
  });

  it("asks for a tab, and for no tab from the one that is open", async () => {
    await renderToolbar(1000, { showAgentTab: true });
    await act(async () => toolbarButton("editor.toolbar.info")?.click());
    expect(mocks.utilityPanelChange).toHaveBeenLastCalledWith("info");

    await renderToolbar(1000, { showAgentTab: true, utilityPanel: "info" });
    await act(async () => toolbarButton("editor.toolbar.info")?.click());
    expect(mocks.utilityPanelChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps the tabs when Share folds into page actions", async () => {
    await renderToolbar(280);

    expect(toolbarButton("comments.discussion")).not.toBeNull();
    expect(shareTrigger()).toBeUndefined();

    const items = await openPageActions();
    expect(items[0]?.textContent).toContain("editor.toolbar.share");
    expect(items[1]?.textContent).toContain("editor.toolbar.copyPageLink");
    expect(menuItem(items, "comments.discussion")).toBeUndefined();
  });

  it("folds by the room the trigger and breadcrumb leave, at the same width", async () => {
    await renderToolbar(380, { compact: true });
    expect(shareTrigger()).toBeDefined();

    await renderToolbar(
      380,
      {
        breadcrumbItems: [
          { id: "parent", title: "Parent" },
          { id: "fold-fixture", title: "Page" },
        ],
      },
      createElement("button", { type: "button" }, "sidebar"),
    );
    expect(shareTrigger()).toBeUndefined();
    expect(toolbarButton("comments.discussion")).not.toBeNull();
  });

  it("keeps the tabs and page actions on the narrowest page", async () => {
    mocks.copy.mockResolvedValue(true);
    await renderToolbar(118);

    expect(shareTrigger()).toBeUndefined();
    expect(toolbarButton("editor.toolbar.copyPageLink")).toBeNull();
    expect(toolbarButton("comments.discussion")).not.toBeNull();

    const items = await openPageActions();
    expect(menuItem(items, "editor.toolbar.share")).toBeDefined();
    await act(async () => menuItem(items, "editor.toolbar.share")!.click());
    await act(async () => Promise.resolve());
    expect(container.querySelector('[data-share-open="true"]')).not.toBeNull();
    expect(
      container.querySelector('[data-share-trigger-hidden="true"]'),
    ).not.toBeNull();
  });

  it("draws a phone's bar with 44 px page actions in a window under 600 px", async () => {
    vi.stubGlobal("innerWidth", 599);
    await renderToolbar(599);

    expect(
      toolbarButton("editor.toolbar.morePageActions")?.className,
    ).toContain("size-11");
    expect(toolbarButton("comments.discussion")?.className).toContain("h-11");
    expect(shareTrigger()).toBeUndefined();
  });

  it("counts checks on a phone's Info tab instead of beside the title", async () => {
    const pill = createElement("span", { "data-checks-pill": true });
    const info = () =>
      container.querySelector('[data-document-panel-tab="info"]');

    await renderToolbar(800, { pageChecksCount: pill, checksToLookAt: 2 });
    expect(container.querySelector("[data-checks-pill]")).not.toBeNull();
    expect(info()?.textContent).toBe("");

    vi.stubGlobal("innerWidth", 599);
    await renderToolbar(599, { pageChecksCount: pill, checksToLookAt: 2 });
    expect(container.querySelector("[data-checks-pill]")).toBeNull();
    expect(info()?.textContent).toBe("2");
  });

  it("ends page actions with Move to Trash below a divider", async () => {
    await renderToolbar(1000, { canDelete: true, onDelete: vi.fn() });
    const trash = (await openPageActions()).pop();
    if (!trash) throw new Error("The page actions menu is empty");

    expect(trash.textContent).toContain("sidebar.moveToTrash");
    expect(trash.querySelector("svg")).not.toBeNull();
    expect(trash.previousElementSibling?.getAttribute("role")).toBe(
      "separator",
    );
  });

  it("groups page actions into the page, its copies, Undo and Redo, and Move to Trash", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    await renderToolbar(1000, {
      canDelete: true,
      canSuggest: true,
      fullWidth: false,
      onDelete: vi.fn(),
      onImport: vi.fn(),
      onToggleFavorite: vi.fn(),
    });
    await openPageActions();

    expect(pageActionGroups()).toEqual([
      [
        "editor.toolbar.suggestEdits",
        "editor.toolbar.fullWidth",
        "editor.toolbar.pin",
        "editor.toolbar.versionHistory",
      ],
      [
        "editor.toolbar.export",
        "contentImport.menuItem",
        "editor.toolbar.notionSync",
      ],
      ["editor.toolbar.undo", "editor.toolbar.redo"],
      ["sidebar.moveToTrash"],
    ]);
  });

  it("leaves no page action alone in its group for someone who can only read", async () => {
    await renderToolbar(1000, { canEdit: false, onToggleFavorite: vi.fn() });
    await openPageActions();

    expect(pageActionGroups()).toEqual([
      [
        "editor.toolbar.pin",
        "editor.toolbar.versionHistory",
        "editor.toolbar.export",
      ],
      ["editor.toolbar.undo", "editor.toolbar.redo"],
    ]);
  });

  it("restores focus to Page actions after closing folded Share", async () => {
    await renderToolbar(118);
    const items = await openPageActions();
    await act(async () => menuItem(items, "editor.toolbar.share")!.click());
    const close =
      container.querySelector<HTMLButtonElement>("[data-share-close]");
    expect(close).not.toBeNull();

    await act(async () => close!.click());
    await act(
      async () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
    expect(document.activeElement).toBe(
      toolbarButton("editor.toolbar.morePageActions"),
    );
  });

  it("keeps the existing clipboard action in page actions", async () => {
    mocks.copy.mockResolvedValue(true);
    await renderToolbar(118);
    const items = await openPageActions();
    await act(async () =>
      menuItem(items, "editor.toolbar.copyPageLink")!.click(),
    );
    expect(mocks.copy).toHaveBeenCalledWith(
      `${window.location.origin}${appPath("/p/fold-fixture")}`,
    );
  });

  it("folds a local file's Share menu into page actions", async () => {
    await renderToolbar(500, {
      source: { mode: "local-files", path: "notes/example.md" },
    });
    expect(shareTrigger()?.getAttribute("aria-label")).toBe(
      "editor.toolbar.share",
    );

    await renderToolbar(118, {
      source: { mode: "local-files", path: "notes/example.md" },
    });
    expect(shareTrigger()).toBeUndefined();
    const items = await openPageActions();
    expect(menuItem(items, "editor.toolbar.copyPageLink")).toBeDefined();
    expect(menuItem(items, "editor.toolbar.createShareableCopy")).toBeDefined();
  });
});
