// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderLeftSidebar } from "./left-sidebar";

const chatProps = vi.hoisted(() => ({ emptyStateText: undefined as unknown }));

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
  AgentChatSurface: (props: { emptyStateText?: string }) => {
    chatProps.emptyStateText = props.emptyStateText;
    return null;
  },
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

const RETURNING_KEY = "chat.returningGreetingChange";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  chatProps.emptyStateText = undefined;
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function chatGreeting({
  designDataReady,
  designIsEmpty,
}: {
  designDataReady: boolean;
  designIsEmpty: boolean;
}) {
  const sidebar = renderLeftSidebar({
    editorCore: {
      t: (key: string) => key,
      mode: "edit",
      isSignedIn: true,
      shortcut: (binding: string) => binding,
    },
    editorHistory: {},
    editorGenerationAndAccess: { designDataReady },
    editorFilesAndSaving: {},
    editorCanvasAndScreens: {},
    editorLiveEditsAndPresence: {},
    editorContentAndComponents: {},
    editorSelectionAndStyles: {},
    editorClipboard: {},
    editorModes: {},
    editorExportAndHandoff: {},
    editorLayerModels: {
      designIsEmpty,
      returningChatGreetingKey: RETURNING_KEY,
      chatMessageCount: 0,
    },
    editorLayerActions: {},
    editorSourceAndSync: {},
    id: "design-one",
    canApplyPendingVisualEditsWithAgent: true,
    projectMenu: null,
    projectTitleControl: null,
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
  return chatProps.emptyStateText;
}

describe("editor chat greeting", () => {
  it("asks for a new design only once the loaded design is empty", async () => {
    expect(
      await chatGreeting({ designDataReady: true, designIsEmpty: true }),
    ).toBe("chat.emptyState");
  });

  it.each([
    ["the design has screens", { designDataReady: true, designIsEmpty: false }],
    [
      "the design is still loading",
      { designDataReady: false, designIsEmpty: true },
    ],
  ])("picks up where the user left off when %s", async (_, state) => {
    expect(await chatGreeting(state)).toBe(RETURNING_KEY);
  });
});
