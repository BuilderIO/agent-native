import {
  isAgentChatHomeHandoffActive,
  navigateWithAgentChatViewTransition,
  useAgentChatHomeHandoff,
  useAgentChatHomeHandoffLinks,
} from "@agent-native/core/client/agent-chat";
import {
  getBrowserTabId,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { isEmbedAuthActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { useIsMcpAppWidgetEmbed } from "@agent-native/core/client/mcp-app-host";
import { HeaderActionsProvider } from "@agent-native/toolkit/app-shell";
import { AgentSidebar, focusAgentChat } from "@agent-native/toolkit/app/chat";
import { useGuidedQuestionFlow } from "@agent-native/toolkit/app/chat/agentkit-chat";
import { isSettingsPathname } from "@agent-native/toolkit/app/settings";
import {
  AppShell,
  AppShellCanvas,
  SidebarToggle,
} from "@agent-native/toolkit/ui/base-ui/app-shell";
import {
  PageHeader,
  PageHeaderTitle,
} from "@agent-native/toolkit/ui/base-ui/page-header";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router";

import { useNavigationState } from "@/hooks/use-navigation-state";
import { DESIGN_CHAT_STORAGE_KEY } from "@/lib/agent-chat";
import { isBuilderHostEmbed } from "@/lib/builder-host-origin";
import { createDesignChatHistory } from "@/lib/design-chat-history";
import {
  designEditorRoute,
  isDesignEditorRoute,
} from "@/lib/design-editor-route";
import { isEmbedChromeRequested } from "@/lib/embed-chrome";
import { cn } from "@/lib/utils";

import { useAnStudioEnabled } from "../../lib/an-studio";
import { DesignComposerContextProvider } from "../editor/DesignComposerContextProvider";
import {
  FigmaLinkComposerBubble,
  useDetectedFigmaComposerLink,
} from "../editor/FigmaLinkComposerBubble";
import { Header, isDesignHomeRoute, MobileHeaderActions } from "./Header";
import { OrganizationInvitations } from "./OrganizationInvitations";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
}

const MobileSidebarContext = createContext<(() => void) | null>(null);

export function useOpenMobileSidebar() {
  return useContext(MobileSidebarContext);
}

const BARE_PREFIXES = ["/present/"];

const EDITOR_PREFIXES = ["/design/", "/visual-edit/", "/extensions"];

type DesignLayoutMode = "host-bare" | "standalone-editor" | "app-shell";

function resolveDesignLayoutMode(input: {
  builderHostEmbed: boolean;
  embedChromeRequested: boolean;
  embedded: boolean;
  hasSession: boolean;
  isDesignEditor: boolean;
  mcpAppWidgetEmbed: boolean;
}): DesignLayoutMode {
  // The MCP App host (ChatGPT, Codex, Claude) owns navigation and chat, so the
  // widget gets no app chrome for any route or session state.
  if (
    input.builderHostEmbed ||
    input.mcpAppWidgetEmbed ||
    (input.isDesignEditor && !input.hasSession && !input.embedded)
  ) {
    return "host-bare";
  }
  if (input.isDesignEditor && (!input.embedded || input.embedChromeRequested)) {
    return "standalone-editor";
  }
  return "app-shell";
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const t = useT();
  const isChatRoute =
    location.pathname === "/chat" || location.pathname.startsWith("/chat/");
  const { session } = useSession();
  const hasSession = Boolean(session?.email);
  const builderHostEmbed = isBuilderHostEmbed();
  const mcpAppWidgetEmbed = useIsMcpAppWidgetEmbed();
  const embedChromeRequested = isEmbedChromeRequested();
  // The shell canvas is embedded without a session, so this cannot be the token
  // check alone or it renders Design's own nav inside Builder.
  const embedded = builderHostEmbed || isEmbedAuthActive();
  useNavigationState(hasSession);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const openMobileSidebar = useCallback(() => setMobileSidebarOpen(true), []);
  const isDesignEditor = isDesignEditorRoute(location.pathname);
  const layoutMode = resolveDesignLayoutMode({
    builderHostEmbed,
    embedChromeRequested,
    embedded,
    hasSession,
    isDesignEditor,
    mcpAppWidgetEmbed,
  });
  const standaloneEditor = layoutMode === "standalone-editor";
  // Settings brings its own navigation, header, and agent toggle, so it
  // renders full width.
  const isSettingsRoute = isSettingsPathname(location.pathname);
  const showAppNav = !standaloneEditor && !isSettingsRoute;
  const showMobileTopBar = showAppNav && !isDesignHomeRoute(location.pathname);
  const browserTabId = getBrowserTabId();
  const {
    link: detectedFigmaComposerLink,
    onComposerTextChange: handleComposerTextChange,
  } = useDetectedFigmaComposerLink();

  const designScope = useMemo(() => {
    const designId = designEditorRoute(location.pathname)?.designId;
    if (!designId) return null;
    return { type: "design" as const, id: designId };
  }, [location.pathname]);
  const anStudioEnabled = useAnStudioEnabled();
  const { data: designRole } = useActionQuery<{ role: string | null }>(
    "get-design-role",
    { designId: designScope?.id ?? "" },
    { enabled: anStudioEnabled && !!designScope },
  );
  const agentAvailable =
    !designRole || designRole.role === "owner" || designRole.role === "editor";
  const designChatHistory = useMemo(
    () => (designScope ? createDesignChatHistory(designScope.id) : undefined),
    [designScope],
  );
  const chatHomeHandoffActive = useAgentChatHomeHandoff({
    storageKey: DESIGN_CHAT_STORAGE_KEY,
    activePath: location.pathname,
    enabled: !isChatRoute,
  });
  const chatHomeHandoffPending = isAgentChatHomeHandoffActive(
    DESIGN_CHAT_STORAGE_KEY,
  );
  useAgentChatHomeHandoffLinks({
    storageKey: DESIGN_CHAT_STORAGE_KEY,
    isChatPath: (pathname) =>
      pathname === "/chat" || pathname.startsWith("/chat/"),
    requireActiveHandoff: true,
  });
  const designQuestionStateKey = designScope
    ? `show-questions:${designScope.id}`
    : "show-questions";
  const showSidebarQuestionsWaitingSlot =
    hasSession && layoutMode === "app-shell" && isDesignEditor;
  const { questions: pendingDesignQuestions } = useGuidedQuestionFlow({
    enabled: showSidebarQuestionsWaitingSlot,
    stateKey: designQuestionStateKey,
    queryKey: [designQuestionStateKey],
    browserTabId,
    refetchInterval: false,
  });
  const designQuestionsWaitingSlot =
    showSidebarQuestionsWaitingSlot && pendingDesignQuestions?.length ? (
      <Text as="div" className="px-4 pb-2 pt-1 text-fg-muted">
        {"Waiting for your answers in the canvas." /* i18n-ignore */}
      </Text>
    ) : null;

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  const isBare = BARE_PREFIXES.some((p) => location.pathname.startsWith(p));
  if (isBare) {
    return <>{children}</>;
  }

  const hideHeader =
    isChatRoute ||
    isSettingsRoute ||
    (!embedded && EDITOR_PREFIXES.some((p) => location.pathname.startsWith(p)));

  function openAgentChatFullscreen(threadId?: string) {
    focusAgentChat();
    const designQuery = designScope
      ? `?designId=${encodeURIComponent(designScope.id)}`
      : "";
    const chatPath = threadId
      ? `/chat/${encodeURIComponent(threadId)}`
      : "/chat";
    navigateWithAgentChatViewTransition(navigate, `${chatPath}${designQuery}`);
  }

  if (layoutMode === "host-bare") {
    return (
      <HeaderActionsProvider>
        <MobileSidebarContext.Provider value={null}>
          <div className="flex h-[100dvh] w-full overflow-hidden bg-surface-app text-fg">
            {/* Matches the standalone editor's depth: a resolving session
                switches modes, and a different tree remounts the editor. */}
            <div className="contents">
              <main
                className={cn(
                  "min-w-0 flex-1",
                  isDesignEditor ? "overflow-hidden" : "overflow-y-auto",
                )}
              >
                {children}
              </main>
            </div>
          </div>
        </MobileSidebarContext.Provider>
      </HeaderActionsProvider>
    );
  }

  if (layoutMode === "standalone-editor") {
    return (
      <HeaderActionsProvider>
        <MobileSidebarContext.Provider value={null}>
          <div className="agent-layout-shell flex h-dvh w-full overflow-hidden bg-surface-app text-fg">
            <div className="agent-layout-main-surface flex h-full flex-1 flex-col overflow-hidden">
              <main className="agent-native-app-main flex-1 overflow-hidden">
                {children}
              </main>
            </div>
          </div>
        </MobileSidebarContext.Provider>
      </HeaderActionsProvider>
    );
  }

  const shell = (
    <AppShell
      className="agent-layout-shell h-dvh w-full"
      sidebarOpen={mobileSidebarOpen}
      onSidebarOpenChange={setMobileSidebarOpen}
    >
      {showAppNav && <Sidebar />}
      <AppShellCanvas className="agent-layout-main-surface overflow-hidden">
        {showMobileTopBar && (
          <PageHeader className="md:hidden">
            <SidebarToggle
              aria-label={t("navigation.openNavigation")}
              mobileOnly
            />
            <PageHeaderTitle>{t("navigation.brand")}</PageHeaderTitle>
          </PageHeader>
        )}
        {!hideHeader && (
          <>
            {!isDesignHomeRoute(location.pathname) ? (
              <MobileHeaderActions />
            ) : null}
            <Header />
          </>
        )}
        <div
          className={cn(
            "agent-native-app-main min-h-0 flex-1",
            isDesignEditor || isChatRoute || isSettingsRoute
              ? "overflow-hidden"
              : "overflow-y-auto",
          )}
        >
          {isDesignEditor || isChatRoute || isSettingsRoute ? null : (
            <OrganizationInvitations
              clearFloatingActions={isDesignHomeRoute(location.pathname)}
            />
          )}
          {children}
        </div>
      </AppShellCanvas>
    </AppShell>
  );

  return (
    <HeaderActionsProvider>
      <MobileSidebarContext.Provider
        value={standaloneEditor ? null : openMobileSidebar}
      >
        {isChatRoute ? (
          shell
        ) : (
          <AgentSidebar
            enabled={agentAvailable}
            composerContextProvider={DesignComposerContextProvider}
            position="right"
            chatViewTransition
            chatViewTransitionHandoff={chatHomeHandoffPending}
            openOnChatRunning={chatHomeHandoffActive}
            onFullscreenRequest={openAgentChatFullscreen}
            storageKey={DESIGN_CHAT_STORAGE_KEY}
            agentPageHref="/settings/agent"
            emptyStateText={t("chat.emptyState")}
            suggestions={[
              t("chat.suggestionLandingPage"),
              t("chat.suggestionBrandMatch"),
              t("chat.suggestionMobile"),
            ]}
            scope={designScope}
            chatHistory={designChatHistory}
            showScopeBadge={false}
            setupCardOwner={
              isDesignHomeRoute(location.pathname) ? "host" : "chat"
            }
            browserTabId={browserTabId}
            threadFooterSlot={designQuestionsWaitingSlot}
            onComposerTextChange={handleComposerTextChange}
            composerSlot={
              <>
                {detectedFigmaComposerLink ? (
                  <FigmaLinkComposerBubble link={detectedFigmaComposerLink} />
                ) : null}
              </>
            }
          >
            {shell}
          </AgentSidebar>
        )}
      </MobileSidebarContext.Provider>
    </HeaderActionsProvider>
  );
}
