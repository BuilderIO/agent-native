// @vitest-environment happy-dom
import React, { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatPaneAppContext } from "../../components/shell/chat-pane-context";
import { TooltipProvider } from "../../components/ui/tooltip";
import ChatRoute from "./chat";

const clientState = vi.hoisted(() => ({
  surfaceProps: null as Record<string, unknown> | null,
  openWorkspaceApp: vi.fn(),
  requestAgentTaskOpen: vi.fn(),
  workspaceApps: [
    {
      id: "content",
      name: "Content",
      description: "Create and edit content",
      path: "/content",
    },
  ],
  workspaceAppsError: null as unknown,
  retryWorkspaceApps: vi.fn(),
  agents: [] as Array<{
    id: string;
    name: string;
    description: string | null;
    path: string;
    content: string;
    scope: "all" | "selected";
    updatedAt: number;
  }>,
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  insertAgentComposerReference: vi.fn(),
  markAgentChatHomeHandoff: vi.fn(),
  readChatFirstMode: () => true,
  navigateWithAgentChatViewTransition: (
    navigate: (path: string) => void,
    path: string,
  ) => navigate(path),
  sendToAgentChat: vi.fn(),
  requestAgentTaskOpen: clientState.requestAgentTaskOpen,
  subscribeAgentChatComposerSubmit: () => () => {},
}));

vi.mock("@agent-native/toolkit/app/chat/AgentChatHome", () => ({
  AgentChatHome: (props: Record<string, unknown>) => {
    clientState.surfaceProps = { mode: "page", ...props };
    return (
      <>
        {props.homeIntroSlot as ReactNode}
        {props.afterComposerSlot as ReactNode}
      </>
    );
  },
}));

vi.mock("../../components/create-app-popover", () => ({
  CreateAppPopover: () => null,
  NewAppButton: () => null,
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({
    data: clientState.agents,
    error: null,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("../../components/layout/Layout", () => ({
  dispatchNavLinkTarget: (path: string) => path,
  useDispatchExtensions: () => undefined,
  useDispatchWorkspaceAppLauncher: () => ({
    apps: clientState.workspaceApps,
    workspaceApps: clientState.workspaceApps,
    workspaceAppsStatus: "ready",
    error: clientState.workspaceAppsError,
    openApp: clientState.openWorkspaceApp,
    retry: clientState.retryWorkspaceApps,
  }),
}));

vi.mock("../../lib/workspace-app-layout", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/workspace-app-layout")>()),
  workspaceAppMatchesQuery: (
    app: { name: string; description?: string },
    query: string,
  ) => `${app.name} ${app.description ?? ""}`.toLowerCase().includes(query),
  orderWorkspaceApps: (apps: unknown[]) => apps,
  useWorkspaceAppLayout: () => ({
    layout: { pinnedIds: [], orderedIds: [] },
    togglePinned: vi.fn(),
  }),
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (path: string) => path,
  appApiPath: (path: string) => path,
  appBasePath: () => "",
  appPath: (path: string) => path,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () => (key: string, values?: { defaultValue?: string; name?: string }) =>
      values?.defaultValue ??
      (key === "dispatch.pages.chatFirstWorkspaceApps"
        ? "Workspace apps"
        : key === "dispatch.pages.chatFirstOpenApp"
          ? `Open ${values?.name}`
          : key === "extensions.optionsFor"
            ? `Options for ${values?.name}`
            : key),
}));

describe("Dispatch ChatRoute", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    clientState.surfaceProps = null;
    clientState.agents = [];
    clientState.openWorkspaceApp.mockReset();
    clientState.requestAgentTaskOpen.mockReset();
    clientState.retryWorkspaceApps.mockReset();
    clientState.workspaceAppsError = null;
    clientState.workspaceApps = [
      {
        id: "content",
        name: "Content",
        description: "Create and edit content",
        path: "/content",
      },
    ];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the centered hero layout for a direct new Chat", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter initialEntries={["/chat"]}>
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    expect(clientState.surfaceProps).toMatchObject({
      mode: "page",
      chatViewTransition: true,
      centerComposerWhenEmpty: true,
      composerLayoutVariant: "hero",
      composerPlaceholder: "mvpHome.placeholderNewChat",
      suppressInlineOpenApp: true,
    });
    expect(container.textContent).toContain("mvpHome.homeTitle");
    expect(clientState.surfaceProps?.suggestions).toEqual([
      "dispatch.pages.suggestionWorkspaceHealth",
      "dispatch.pages.suggestionOnboardingApp",
      "dispatch.pages.suggestionAnalyticsAgents",
    ]);
    expect(clientState.surfaceProps?.afterComposerSlot).toBeTruthy();
  });

  it("names the open app and drops the app grid when an app opens before a chat", async () => {
    await act(async () => {
      root.render(
        <ChatPaneAppContext.Provider value={{ id: "mail", name: "Mail" }}>
          <MemoryRouter initialEntries={["/chat"]}>
            <ChatRoute />
          </MemoryRouter>
        </ChatPaneAppContext.Provider>,
      );
    });

    expect(clientState.surfaceProps).toMatchObject({
      centerComposerWhenEmpty: false,
      composerLayoutVariant: "default",
      composerPlaceholder: "mvpHome.placeholderApp",
    });
    expect(clientState.surfaceProps?.afterComposerSlot).toBeNull();
    expect(container.textContent).toContain("mvpHome.newChatWithApp");
    expect(container.textContent).not.toContain("mvpHome.homeTitle");
  });

  it("asks for a reply inside a chat", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/chat/thread-1"]}>
          <ChatRoute />
        </MemoryRouter>,
      );
    });

    expect(clientState.surfaceProps?.composerPlaceholder).toBe(
      "mvpHome.placeholderReply",
    );
  });

  it("opens a Dispatch run with its Agent Teams parent context", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter
            initialEntries={[
              {
                pathname: "/chat",
                state: {
                  dispatchThread: {
                    id: "run-open-1",
                    threadId: "child-thread",
                    parentThreadId: "parent-thread",
                    description: "Review the Slides task",
                    name: "Slides review",
                  },
                },
              },
            ]}
          >
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(clientState.requestAgentTaskOpen).toHaveBeenCalledOnce();
    expect(clientState.requestAgentTaskOpen).toHaveBeenCalledWith({
      threadId: "child-thread",
      parentThreadId: "parent-thread",
      description: "Review the Slides task",
      name: "Slides review",
    });
  });

  it("renders the colored app directory below the empty chat composer", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter initialEntries={["/chat"]}>
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    const appButton = container.querySelector<HTMLButtonElement>(
      ".dispatch-home-app__open",
    );
    expect(appButton?.textContent).toContain("Content");
    expect(
      appButton?.querySelector(".dispatch-app-mark")?.getAttribute("style"),
    ).toContain("16 185 129");

    await act(async () => {
      appButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(clientState.openWorkspaceApp).toHaveBeenCalledWith(
      expect.objectContaining({ id: "content", name: "Content" }),
    );
  });

  it("keeps loaded apps visible and offers retry after a partial list failure", async () => {
    clientState.workspaceAppsError = new Error("grant app list unavailable");

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter initialEntries={["/chat"]}>
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    expect(container.textContent).toContain("Content");
    expect(container.textContent).toContain("dispatch.pages.dataLoadFailed");
    const retryButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("dispatch.pages.tryAgain"),
    );
    expect(retryButton).toBeTruthy();

    await act(async () => {
      retryButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(clientState.retryWorkspaceApps).toHaveBeenCalledOnce();
  });

  it("starts bottom-pinned when an Overview prompt is transitioning in", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter
            initialEntries={[
              {
                pathname: "/chat",
                state: {
                  dispatchPrompt: {
                    id: "overview-prompt",
                    message: "Route this across my apps",
                    selectedModel: "auto",
                  },
                },
              },
            ]}
          >
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    expect(clientState.surfaceProps).toHaveProperty(
      "centerComposerWhenEmpty",
      false,
    );
    expect(clientState.surfaceProps).toHaveProperty(
      "composerLayoutVariant",
      "default",
    );
    expect(clientState.surfaceProps).toHaveProperty(
      "suppressInlineOpenApp",
      true,
    );
    expect(clientState.surfaceProps?.suggestions).toEqual([]);
    expect(container.textContent).not.toContain("mvpHome.homeTitle");

    await act(async () => {
      vi.runOnlyPendingTimers();
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("mvpHome.homeTitle");
  });

  it("keeps an agent chat scoped and preserves the scope in thread URLs", async () => {
    clientState.agents = [
      {
        id: "agent-1",
        name: "Research Partner",
        description: "Synthesizes research",
        path: "agents/research-partner.md",
        content: "instructions",
        scope: "all",
        updatedAt: 1,
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter
            initialEntries={["/chat?agent=agents/research-partner.md"]}
          >
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    expect(clientState.surfaceProps).toMatchObject({
      scope: {
        type: "agent",
        id: "agent-1",
        label: "Research Partner",
      },
      storageKey: "dispatch-agent-agent-1",
      composerPlaceholder: "Ask Research Partner...",
    });
    expect(
      (
        clientState.surfaceProps?.threadUrlSync as {
          getPath: (id: string) => string;
        }
      ).getPath("thread-1"),
    ).toBe("/chat/thread-1?agent=agents%2Fresearch-partner.md");
  });

  it("keeps threaded chats free of request ID chrome", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter initialEntries={["/chat/chat-123"]}>
            <ChatRoute />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    expect(clientState.surfaceProps?.suggestions).toEqual([]);
    expect(clientState.surfaceProps?.contentClassName).toBe("max-w-none");
    expect(clientState.surfaceProps?.surfaceClassName).toBe(
      "dispatch-chat-panel",
    );
    expect(container.textContent).not.toContain("Request ID");
  });

  it("ignores stale threadUrlSync navigations after leaving /chat for /apps", async () => {
    let observedPath = "";
    let moveToApps: (() => void) | undefined;

    function LocationProbe() {
      const location = useLocation();
      const navigate = useNavigate();
      observedPath = location.pathname;
      moveToApps = () => {
        void navigate("/apps");
      };
      return null;
    }

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter initialEntries={["/chat"]}>
            <LocationProbe />
            <Routes>
              <Route path="/chat/*" element={<ChatRoute />} />
              <Route path="/apps" element={<div data-testid="apps-page" />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    const staleNavigate = (
      clientState.surfaceProps?.threadUrlSync as {
        navigate: (path: string, options?: { replace?: boolean }) => void;
      }
    ).navigate;
    expect(observedPath).toBe("/chat");

    await act(async () => {
      moveToApps?.();
    });
    expect(observedPath).toBe("/apps");

    await act(async () => {
      staleNavigate("/chat/thread-late");
    });
    expect(observedPath).toBe("/apps");
  });

  it("ignores threadUrlSync navigations when window.location already left /chat", async () => {
    let observedPath = "";
    function LocationProbe() {
      observedPath = useLocation().pathname;
      return null;
    }

    window.history.replaceState(null, "", "/chat");
    try {
      await act(async () => {
        root.render(
          <TooltipProvider>
            <MemoryRouter initialEntries={["/chat"]}>
              <LocationProbe />
              <Routes>
                <Route path="/chat/*" element={<ChatRoute />} />
                <Route path="/apps" element={<div />} />
              </Routes>
            </MemoryRouter>
          </TooltipProvider>,
        );
      });

      const syncNavigate = (
        clientState.surfaceProps?.threadUrlSync as {
          navigate: (path: string, options?: { replace?: boolean }) => void;
        }
      ).navigate;

      window.history.replaceState(null, "", "/apps");
      await act(async () => {
        syncNavigate("/chat/thread-late");
      });
      expect(observedPath).toBe("/chat");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });
});
