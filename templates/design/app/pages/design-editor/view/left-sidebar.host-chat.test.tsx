// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  AgentChatSurface: ({
    suggestionLayout,
    collapseShortcut,
  }: {
    suggestionLayout?: string;
    collapseShortcut?: string;
  }) => (
    <div
      data-test-agent-chat-surface
      data-suggestion-layout={suggestionLayout}
      data-collapse-shortcut={collapseShortcut}
    />
  ),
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
  FirstRunStart: () => <div data-test-first-run-start />,
}));
vi.mock("@/components/design/LayersPanel", () => ({ LayersPanel: () => null }));
vi.mock("@/components/design/TokensPanel", () => ({ TokensPanel: () => null }));
vi.mock("@/components/editor/DesignComposerContextProvider", () => ({
  DesignComposerContextProvider: () => null,
}));
vi.mock("@/components/editor/FigmaLinkComposerBubble", () => ({
  FigmaLinkComposerBubble: () => null,
}));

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

async function renderSidebar(
  hostChat: boolean,
  mode = "edit",
  editorLayerModels: Record<string, unknown> = {},
) {
  const sidebar = renderLeftSidebar({
    editorCore: {
      t: (key: string) => key,
      mode,
      isSignedIn: true,
      hostChat,
      shortcut: (binding: string) => binding,
    },
    editorHistory: { designLeftPanel: "agent" },
    editorGenerationAndAccess: { canEditDesign: true },
    editorFilesAndSaving: {},
    editorCanvasAndScreens: {},
    editorLiveEditsAndPresence: {},
    editorContentAndComponents: {},
    editorSelectionAndStyles: {},
    editorClipboard: {},
    editorModes: {},
    editorExportAndHandoff: {},
    editorLayerModels,
    editorLayerActions: {},
    editorSourceAndSync: {},
    id: "design-one",
    canApplyPendingVisualEditsWithAgent: true,
    projectMenu: <button type="button">Menu</button>,
    projectTitleControl: <span>Title</span>,
    saveStatus: null,
    minimalUiToggle: null,
    leftContentWidth: 320,
    leftSidebarVisible: true,
  } as unknown as Parameters<typeof renderLeftSidebar>[0]);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/design/design-one"]}>
        <TooltipProvider>{sidebar}</TooltipProvider>
      </MemoryRouter>,
    ),
  );
  return {
    tabs: [...container.querySelectorAll("[data-design-left-tab]")].map((tab) =>
      tab.getAttribute("data-design-left-tab"),
    ),
    agentChat: container.querySelector("[data-test-agent-chat-surface]"),
    suggestionLayout: container
      .querySelector("[data-test-agent-chat-surface]")
      ?.getAttribute("data-suggestion-layout"),
    filePanelFirstRun: container.querySelector(
      "[data-design-first-run-start] [data-test-first-run-start]",
    ),
    agentPanelShown: container
      .querySelector("[data-design-agent-panel]")
      ?.classList.contains("flex"),
  };
}

describe("left column agent chat", () => {
  it("shows the Agent tab and its chat in a standalone browser", async () => {
    const sidebar = await renderSidebar(false);
    expect(sidebar.tabs).toEqual(["agent", "file", "library"]);
    expect(sidebar.agentChat).not.toBeNull();
    expect(sidebar.suggestionLayout).toBe("wrap");
    expect(sidebar.agentChat?.getAttribute("data-collapse-shortcut")).toBe(
      "$mod+shift+\\",
    );
    expect(sidebar.agentPanelShown).toBe(true);
  });

  it.each(["edit", "interact"])(
    "has no Agent tab or chat when a host chat owns the pane (%s mode)",
    async (mode) => {
      const sidebar = await renderSidebar(true, mode);
      expect(sidebar.tabs).not.toContain("agent");
      expect(sidebar.agentChat).toBeNull();
      expect(sidebar.agentPanelShown).toBe(false);
    },
  );

  it("keeps the starter templates for an empty design when the host owns chat", async () => {
    const empty = { designIsEmpty: true, chatMessageCount: 0 };
    expect(
      (await renderSidebar(true, "edit", empty)).filePanelFirstRun,
    ).not.toBeNull();
    expect(
      (await renderSidebar(false, "edit", empty)).filePanelFirstRun,
    ).toBeNull();
    expect(
      (await renderSidebar(true, "edit", { designIsEmpty: false }))
        .filePanelFirstRun,
    ).toBeNull();
  });
});
