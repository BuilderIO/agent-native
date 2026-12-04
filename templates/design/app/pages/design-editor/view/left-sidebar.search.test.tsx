// @vitest-environment happy-dom

import { COMMAND_MENU_OPEN_EVENT } from "@agent-native/toolkit/app/shared";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import { renderLeftSidebar } from "./left-sidebar";

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({ data: undefined, isError: false }),
  useActionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  DEFAULT_LOCALE: "en-US",
  useOptionalLocale: () => undefined,
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentChatSurface: () => null,
}));
vi.mock("@agent-native/toolkit/app/feedback", () => ({
  FeedbackButton: () => null,
}));
vi.mock("@agent-native/toolkit/app/org", () => ({ OrgSwitcher: () => null }));
vi.mock("@/components/design/DesignExtensionsPanel", () => ({
  AssetLibraryPanel: () => null,
  DesignExtensionsPanel: () => null,
}));
vi.mock("@/components/design/editor/LeftPanelHeader", () => ({
  LeftPanelHeader: () => null,
}));
vi.mock("@/components/design/editor/ReadOnlyEditorPanel", () => ({
  ReadOnlyEditorPanel: () => null,
}));
vi.mock("@/components/design/FirstRunStart", () => ({
  FirstRunStart: () => null,
}));
vi.mock("@/components/design/LayersPanel", () => ({ LayersPanel: () => null }));
vi.mock("@/components/design/TokensPanel", () => ({ TokensPanel: () => null }));
vi.mock("@/components/editor/DesignComposerContextProvider", () => ({
  DesignComposerContextProvider: () => null,
}));
vi.mock("@/components/editor/FigmaLinkComposerBubble", () => ({
  FigmaLinkComposerBubble: () => null,
}));

function LocationProbe() {
  const location = useLocation();
  return <output data-current-route>{location.pathname}</output>;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function renderHead(editorCore: Record<string, unknown>) {
  const sidebar = renderLeftSidebar({
    editorCore: { t: (key: string) => key, mode: "edit", ...editorCore },
    editorHistory: {},
    editorGenerationAndAccess: {},
    editorFilesAndSaving: {},
    editorCanvasAndScreens: {},
    editorLiveEditsAndPresence: {},
    editorContentAndComponents: {},
    editorSelectionAndStyles: {},
    editorClipboard: {},
    editorModes: {},
    editorExportAndHandoff: {},
    editorLayerModels: {},
    editorLayerActions: {},
    editorSourceAndSync: {},
    id: "design-one",
    canApplyPendingVisualEditsWithAgent: false,
    projectMenu: <button type="button">Menu</button>,
    projectTitleControl: <span>Title</span>,
    saveStatus: null,
    minimalUiToggle: <button type="button" data-test-toggle />,
    leftContentWidth: 320,
    leftSidebarVisible: true,
  } as unknown as Parameters<typeof renderLeftSidebar>[0]);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/design/design-one"]}>
        <TooltipProvider>
          {sidebar}
          <LocationProbe />
        </TooltipProvider>
      </MemoryRouter>,
    ),
  );
  return container.querySelector<HTMLButtonElement>(
    '[data-design-chrome-region="left-header"] button[aria-label="designEditor.columnHead.search"]',
  );
}

describe("left column footer What's New", () => {
  it("opens updates without leaving the current design", async () => {
    await renderHead({ isSignedIn: true });
    const whatsNew = container.querySelector<HTMLElement>(
      '[data-design-left-footer] [aria-label="designEditor.columnHead.whatsNew"]',
    );
    if (!whatsNew) throw new Error("What's New control is missing");

    await act(async () => whatsNew.click());

    expect(container.querySelector("[data-current-route]")?.textContent).toBe(
      "/design/design-one",
    );
    expect(
      document.querySelector("[data-design-whats-new-popover]"),
    ).not.toBeNull();
    const updates = document.querySelectorAll(
      "[data-design-whats-new-preview] li",
    );
    expect(updates.length).toBeGreaterThan(0);
    expect(updates.length).toBeLessThanOrEqual(3);

    const viewAll = document.querySelector<HTMLAnchorElement>(
      "[data-design-whats-new-view-all]",
    );
    if (!viewAll) throw new Error("View all updates link is missing");
    expect(viewAll.textContent).toBe("designEditor.columnHead.viewAllUpdates");

    await act(async () => viewAll.click());
    expect(container.querySelector("[data-current-route]")?.textContent).toBe(
      "/settings/whats-new",
    );
  });
});

describe("left column head Search", () => {
  it("sits before the file panel toggle and opens the command menu", async () => {
    const opened = vi.fn();
    window.addEventListener(COMMAND_MENU_OPEN_EVENT, opened);
    try {
      const search = await renderHead({ isSignedIn: true });
      if (!search) throw new Error("Search button is missing");
      expect(search.nextElementSibling?.hasAttribute("data-test-toggle")).toBe(
        true,
      );

      await act(async () => search.click());
      expect(opened).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener(COMMAND_MENU_OPEN_EVENT, opened);
    }
  });

  it.each([
    ["signed out", { isSignedIn: false }],
    ["inside a host's editor", { isSignedIn: true, hostEmbeddedEditor: true }],
  ])("is left out %s, where no command menu is mounted", async (_, core) => {
    expect(await renderHead(core)).toBeNull();
  });
});
