import {
  CHAT_FIRST_MODE_CHANGED_EVENT,
  chatFirstSurfaceTabId,
  closeChatFirstSessionWatch,
  emitChatFirstSessionWatch,
  getChatFirstSurfaceTabsStore,
  navigateWithAgentChatViewTransition,
  readChatFirstMode,
  resolveChatFirstBrowserTarget,
  subscribeChatFirstOpenBrowser,
  subscribeChatFirstOpenApp,
  subscribeChatFirstOpenAppStart,
  useChatFirstSessionWatch,
  useChatFirstSurfacePanel,
  useChatFirstSurfaceResize,
  useChatFirstSurfaceTabs,
  type ChatFirstAppRegistration,
  type ChatFirstAppLayoutPreference,
  type ChatFirstAppResolution,
  type ChatFirstAppSurfacePlacement,
  type ChatFirstOpenBrowserDetail,
  type ChatFirstOpenAppDetail,
  type ChatFirstSessionReference,
  type ChatFirstSurfaceTab,
  type ChatFirstSurfaceKind,
  useAgentChatHomeHandoff,
  useAgentChatHomeHandoffLinks,
  useChatThreads,
  subscribeAgentChatComposerSubmit,
} from "@agent-native/core/client/agent-chat";
import { appBasePath, appPath } from "@agent-native/core/client/api-path";
import {
  readClientAppState,
  setClientAppState,
  writeClientAppState,
} from "@agent-native/core/client/application-state";
import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import {
  useFeatureFlagState,
  type FeatureFlagState,
} from "@agent-native/core/client/feature-flags";
import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { SETTINGS_REDESIGN_FLAG } from "@agent-native/core/feature-flags/registry";
import type { AgentRun } from "@agent-native/core/progress/types";
import {
  AgentToggleButton,
  AgentSidebar,
  focusAgentChat,
} from "@agent-native/toolkit/app/chat/AgentSidebar";
import { defaultChatFirstCopy } from "@agent-native/toolkit/app/chat/chat-first-copy";
import type {
  ChatFirstAgentActivity,
  ChatFirstAppItem,
  ChatFirstCopy,
  ChatFirstEmbedTarget,
} from "@agent-native/toolkit/app/chat/chat-first/types";
import {
  OwnershipChatHistoryRail,
  ownDraftRows,
  useOwnershipChatHistory,
} from "@agent-native/toolkit/app/chat/ownership-history";
import { DESKTOP_DOWNLOAD_URL } from "@agent-native/toolkit/app/desktop-download";
import { FeedbackButton } from "@agent-native/toolkit/app/feedback";
import { NotificationsBell } from "@agent-native/toolkit/app/notifications";
import {
  type AccountMenuUtilityLink,
  InvitationBanner,
  OrgSwitcher,
} from "@agent-native/toolkit/app/org";
import { RunsTray } from "@agent-native/toolkit/app/progress";
import { isSettingsPathname } from "@agent-native/toolkit/app/settings";
import {
  AppSidebarFooter,
  AppSidebarHeader,
} from "@agent-native/toolkit/app/shared";
import { ChatHistoryMenuItem } from "@agent-native/toolkit/chat-history";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconApps,
  IconBrandSlack,
  IconBrandTelegram,
  IconHierarchy2,
  IconMessageQuestion,
  IconBroadcast,
  IconLayoutSidebar,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconSettings,
  IconShield,
  IconWorld,
  IconDeviceDesktop,
} from "@tabler/icons-react";
import {
  createContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useContext,
  useCallback,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { useIsMobile } from "../../hooks/use-mobile";
import {
  firstTaggedAppId,
  recordChatAppMark,
  useChatAppMarks,
} from "../../lib/chat-app-marks";
import {
  chatFirstPaneSignature,
  planChatFirstAppRoute,
  type ChatFirstAppRouteAnswer,
  type ChatFirstAppRouteRecord,
} from "../../lib/chat-first-app-route";
import {
  createTurnViewportLock,
  delegatedAppFromToolStart,
  resolveDispatchChatFirstAppTarget,
  visibleChatFirstSurfaceTabId,
} from "../../lib/chat-first-pane";
import {
  readChatHistoryIncludesExternal,
  useChatHistoryIncludesExternal,
  writeChatHistoryIncludesExternal,
} from "../../lib/chat-history-source";
import { isPublicDispatchHost } from "../../lib/dispatch-host";
import { getDispatchRunThreadContext } from "../../lib/dispatch-run-thread.js";
import {
  chatFirstExternalApps,
  filterBuiltInApps,
  type ConnectedAppSummary,
} from "../../lib/other-apps";
import { cn } from "../../lib/utils";
import {
  useWorkspaceAppLayout,
  appListsStatus,
  type WorkspaceAppsStatus,
} from "../../lib/workspace-app-layout";
import {
  isDispatchWorkspaceAppId,
  isPathMountedWorkspaceApp,
  isWorkspaceAppVisibleInDefaultLaunchers,
  isWorkspaceSsoApp,
  mergeChatFirstWorkspaceApps,
  navigateToWorkspaceApp,
  shouldOpenWorkspaceAppInTopWindow,
  workspaceAppIdFromRoute,
  workspaceAppInitialPathFromPathname,
  workspaceAppDirectHref,
  workspaceAppDirectLaunchHref,
  workspaceAppHref,
  workspaceAppRoute,
  workspaceAppTargetPath,
  type WorkspaceAppSummary,
} from "../../lib/workspace-apps";
import {
  CHAT_FIRST_PANE_BINDING_MAX_AGE_MS,
  CHAT_FIRST_PANE_CONTEXT_STATE_KEY,
  CHAT_FIRST_PANE_STATE_KEY,
  parsePersistedChatFirstPane,
} from "../../shared/chat-first-pane";
import { AppIcon } from "../app-icon";
import { useBuilderWorkspaceUrl } from "../build-in-builder";
import {
  AgentChatSurface,
  ChatFirstAgentsPane,
  ChatFirstAppPane,
  ChatFirstBrowserPane,
  ChatFirstSessionWatchPane,
  ChatFirstSurfaceContent,
  ChatFirstSurfacePanel,
  ChatFirstSurfacePanelToggle,
  ChatFirstSurfaceTabs,
} from "../deferred-chat-components.js";
import { AppPaneHeader } from "../shell/app-pane-header";
import { useChatColumnWidth } from "../shell/chat-column-width";
import { ChatHeader } from "../shell/chat-header";
import {
  type ChatPaneApp,
  ChatPaneAppContext,
} from "../shell/chat-pane-context";
import { DispatchSidebar } from "../shell/dispatch-sidebar";
import { chatThreadPath, useSidebarChats } from "../shell/use-sidebar-chats";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "../ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  usePrefetchChatFirstEmbedSession,
  useWarmWorkspaceAppIds,
  WorkspaceAppChatRail,
  WorkspaceAppFrame,
  type WorkspaceAppViewReader,
  WorkspaceAppKeepAlive,
  useWorkspaceAppChildBrowserTab,
} from "../workspace-app-host";
import {
  AppNotice,
  WorkspaceAppLayoutNotice,
} from "../workspace-app-layout-notice";
import { Header } from "./Header";
import {
  HeaderActionsProvider,
  useHeaderActions,
  useHeaderTitle,
} from "./HeaderActions";

export { buildChatFirstEmbedSessionInput } from "../workspace-app-host";

export type DispatchNavSection = "primary" | "operations";

export type DispatchNavIcon = ComponentType<{
  size?: number | string;
  className?: string;
}>;

export interface DispatchNavItem {
  id: string;
  to: string;
  label: string;
  icon?: DispatchNavIcon;
  section?: DispatchNavSection;
  match?: (pathname: string) => boolean;
  adminTo?: string;
}

export interface DispatchExtensionConfig {
  chatFirst?: boolean;
  navItems?: readonly DispatchNavItem[];
  /** App-owned downloads listed in the account menu. */
  utilityLinks?: readonly AccountMenuUtilityLink[];
  queryKeys?: readonly string[];
}

const PRIMARY_NAV_ITEMS = [
  {
    id: "overview",
    to: "/overview",
    label: "Overview",
    icon: IconBroadcast,
    section: "primary",
  },
  {
    id: "chat",
    to: "/chat",
    label: "Chat",
    icon: IconMessageQuestion,
    section: "primary",
  },
  {
    id: "apps",
    to: "/apps",
    label: "Apps",
    icon: IconApps,
    section: "primary",
  },
  {
    id: "agents",
    to: "/agents",
    label: "Agents",
    icon: IconHierarchy2,
    section: "primary",
  },
] as const satisfies readonly DispatchNavItem[];

const BOTTOM_NAV_ITEMS = [
  {
    id: "admin",
    to: "/admin",
    label: "Admin",
    icon: IconShield,
  },
  {
    id: "settings",
    to: "/settings",
    label: "Settings",
    icon: IconSettings,
  },
] as const satisfies readonly DispatchNavItem[];

const EMPTY_NAV_ITEMS: readonly DispatchNavItem[] = [];
const DISPATCH_SIDEBAR_LABEL = "Dispatch";

export interface DispatchSidebarBrandProps {
  brandName?: ReactNode;
  brandIcon?: ReactNode;
}

export interface DispatchNavContentProps extends DispatchSidebarBrandProps {
  onNavigate?: () => void;
  /** Phone drawer: closes it from the sidebar's own button. */
  onClose?: () => void;
  extensions?: DispatchExtensionConfig;
  chatFirstMode?: boolean;
  chatFirstEmbedded?: boolean;
  collapsed?: boolean;
  collapsible?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  chatFirstAppLayout?: ChatFirstAppLayoutPreference;
  onChatFirstTogglePinned?: (appId: string) => void;
  chatFirstApps?: readonly ChatFirstAppItem[];
  chatFirstAppsStatus?: WorkspaceAppsStatus;
  chatFirstAppsError?: string | null;
  chatFirstActiveAppId?: string;
  onChatFirstNewChat?: () => void;
  onChatFirstAppOpen?: (app: ChatFirstAppItem) => void;
  onChatFirstAppsRetry?: () => void;
}

export interface DispatchLayoutProps extends DispatchSidebarBrandProps {
  children: ReactNode;
  extensions?: DispatchExtensionConfig;
  agentPageHref?: string;
  notice?: ReactNode;
}

const CHROMELESS_PATHS = ["/approval", "/browser-chat", "/browser-connect"];
const CHAT_FIRST_ROUTE_TIMEOUT_MS = 6_000;
const CHAT_FIRST_PANE_READ_TIMEOUT_MS = 450;
const NO_CHAT_FIRST_APPS: ChatFirstAppItem[] = [];
const NO_CHAT_APP_MARKS: ReadonlyMap<string, string> = new Map();
const SIDEBAR_COLLAPSE_KEY = "dispatch.sidebar.collapsed";
export const CHAT_FIRST_SURFACE_PANEL_TOGGLE_CLASS_NAME =
  "absolute right-3 top-2 z-20";

interface DispatchChatFirstPane {
  appId: string;
  placement?: ChatFirstAppSurfacePlacement;
  path?: string;
  view?: string;
}

interface DispatchAgentThreadSummary {
  id: string;
  title: string;
  preview?: string;
  snippet?: string;
  updatedAt?: number;
}

interface SearchAgentThreadsResult {
  threads: DispatchAgentThreadSummary[];
}

const DispatchExtensionsContext = createContext<
  DispatchExtensionConfig | undefined
>(undefined);
interface DispatchWorkspaceAppLauncher {
  /** Empty until `workspaceAppsStatus` is "ready". */
  workspaceApps: readonly WorkspaceAppSummary[];
  // Waits for the hosted list too, which is only queried on chat routes and in
  // chat-first mode; elsewhere it stays "loading".
  workspaceAppsStatus: WorkspaceAppsStatus;
  error?: unknown;
  errorQueryName?: "list-workspace-apps" | "list-connected-agents";
  openApp: (app: ChatFirstAppItem) => void;
  retry: () => void;
}

const DispatchWorkspaceAppLauncherContext =
  createContext<DispatchWorkspaceAppLauncher | null>(null);

export function useDispatchExtensions(): DispatchExtensionConfig | undefined {
  return useContext(DispatchExtensionsContext);
}

export function useDispatchWorkspaceAppLauncher() {
  return useContext(DispatchWorkspaceAppLauncherContext);
}

function pageOwnsToolbar(pathname: string): boolean {
  if (pathname === "/tools" || pathname.startsWith("/tools/")) return true;
  if (pathname === "/extensions" || pathname.startsWith("/extensions/"))
    return true;
  if (pathname.startsWith("/apps/")) return true;
  return false;
}

function sectionFor(item: DispatchNavItem): DispatchNavSection {
  return item.section ?? "operations";
}

function navItemMatchesPath(item: DispatchNavItem, pathname: string): boolean {
  if (item.match) {
    try {
      if (item.match(pathname)) return true;
    } catch {
      return false;
    }
  }
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function navItemsForSection(
  items: readonly DispatchNavItem[],
  section: DispatchNavSection,
): DispatchNavItem[] {
  return items.filter((item) => sectionFor(item) === section);
}

function localDispatchPath(pathname: string): string {
  const basePath = appBasePath();
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

export function isElectronEmbeddedSearch(search: string): boolean {
  return new URLSearchParams(search).get("electron") === "1";
}

export function shouldAutoCollapseDispatchSidebar(pathname: string): boolean {
  return localDispatchPath(pathname).startsWith("/apps/");
}

export function shouldQueryChatFirstApps(
  isChatRoute: boolean,
  chatFirstMode: boolean,
): boolean {
  return isChatRoute || chatFirstMode;
}

/**
 * The redesigned Settings brings its own navigation, header, and agent
 * toggle, so it renders full width. While the flag loads it shows the
 * shell's skeleton, which needs the same frame.
 */
export function isRedesignedSettingsPath(
  pathname: string,
  settingsRedesign: FeatureFlagState,
): boolean {
  return (
    isSettingsPathname(localDispatchPath(pathname)) &&
    (settingsRedesign.enabled || settingsRedesign.status === "loading")
  );
}

export function dispatchNavLinkTarget(path: string): string {
  if (typeof window === "undefined") return path;
  const basePath = appBasePath();
  if (!basePath) return path;
  const pathname = window.location.pathname;
  const routerHasBasename =
    pathname === basePath || pathname.startsWith(`${basePath}/`);
  return routerHasBasename ? path : appPath(path);
}

function chatFirstResolutionMessage(
  reason: Exclude<ChatFirstAppResolution, { status: "ready" }>["reason"],
): string {
  switch (reason) {
    case "empty-detail":
      return "The agent did not provide an app target to open.";
    case "invalid-url":
      return "The requested app route was not registered for this workspace app.";
    case "unknown-app":
      return "That app is not available in this workspace.";
  }
  return "The requested app could not be opened.";
}

function chatFirstBrowserResolutionMessage(
  reason: "empty-detail" | "invalid-url",
): string {
  return reason === "empty-detail"
    ? "The agent did not provide a browser URL to open."
    : "The requested browser URL is not a safe HTTP(S) address.";
}

const DISPATCH_CHAT_FIRST_COPY_KEYS: Record<string, string> = {
  workspaceApps: "chatFirstWorkspaceApps",
  createWorkspaceApp: "chatFirstCreateWorkspaceApp",
  openApp: "chatFirstOpenApp",
  openInNewTab: "chatFirstOpenInNewTab",
  appsLoadError: "chatFirstAppsLoadError",
  noWorkspaceApps: "chatFirstNoWorkspaceApps",
  createApp: "chatFirstCreateApp",
  retry: "chatFirstRetry",
  unpinApp: "unpinApp",
  pinApp: "pinApp",
  openSideSurfaces: "chatFirstOpenSideSurfaces",
  closeTab: "chatFirstCloseTab",
  close: "chatFirstClose",
  closeOthers: "chatFirstCloseOthers",
  closeToRight: "chatFirstCloseToRight",
  closeAll: "chatFirstCloseAll",
  unavailable: "chatFirstUnavailable",
  openActivity: "chatFirstOpenActivity",
  deferred: "chatFirstDeferred",
  browserBack: "chatFirstBrowserBack",
  browserForward: "chatFirstBrowserForward",
  browserReload: "chatFirstBrowserReload",
  browserAddress: "chatFirstBrowserAddress",
  browserOpenExternal: "chatFirstBrowserOpenExternal",
  browserClose: "chatFirstBrowserClose",
  browserPage: "chatFirstBrowserPage",
  browserInvalidUrl: "chatFirstBrowserInvalidUrl",
  appUnavailable: "chatFirstAppUnavailable",
  appLoading: "chatFirstLoadingApp",
  watchSession: "chatFirstWatchSession",
  copySessionId: "chatFirstCopySessionId",
  sessionIdCopied: "chatFirstSessionIdCopied",
  watchingSession: "chatFirstWatchingSession",
  session: "chatFirstSession",
  stopWatchingSession: "chatFirstStopWatchingSession",
  stopWatching: "chatFirstStopWatching",
  watchedSession: "chatFirstWatchedSession",
  agentsTitle: "chatFirstAgentsTitle",
};

const DISPATCH_CHAT_FIRST_SURFACE_COPY_KEYS: Record<
  string,
  { label: string; reason: string }
> = {
  browser: {
    label: "chatFirstSurfaceBrowserLabel",
    reason: "chatFirstSurfaceBrowserReason",
  },
  terminal: {
    label: "chatFirstSurfaceTerminalLabel",
    reason: "chatFirstSurfaceTerminalReason",
  },
  files: {
    label: "chatFirstSurfaceFilesLabel",
    reason: "chatFirstSurfaceFilesReason",
  },
  diff: {
    label: "chatFirstSurfaceDiffLabel",
    reason: "chatFirstSurfaceDiffReason",
  },
  "side-chat": {
    label: "chatFirstSurfaceSideChatLabel",
    reason: "chatFirstSurfaceSideChatReason",
  },
  agents: {
    label: "chatFirstSurfaceAgentsLabel",
    reason: "chatFirstSurfaceAgentsReason",
  },
};

function createDispatchChatFirstCopy(
  t: (key: string, options?: Record<string, unknown>) => string,
): ChatFirstCopy {
  return (key, values) => {
    if (key.startsWith("surface.")) {
      const [, kind, field] = key.split(".");
      const surface = DISPATCH_CHAT_FIRST_SURFACE_COPY_KEYS[kind];
      const translationKey =
        surface && (field === "label" || field === "reason")
          ? surface[field]
          : undefined;
      if (translationKey) {
        return t(`dispatch.pages.${translationKey}`, {
          ...(values ?? {}),
          defaultValue: defaultChatFirstCopy(key, values),
        });
      }
    }
    const translationKey = DISPATCH_CHAT_FIRST_COPY_KEYS[key];
    if (!translationKey) {
      return t(`agentChat.chatFirst.${key}`, {
        ...(values ?? {}),
        defaultValue: defaultChatFirstCopy(key, values),
      });
    }
    return t(`dispatch.pages.${translationKey}`, {
      ...(values ?? {}),
      defaultValue: defaultChatFirstCopy(key, values),
    });
  };
}

function threadIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/chat\/([^/]+)/);
  if (!match) return null;
  try {
    const value = decodeURIComponent(match[1]).trim();
    return value || null;
  } catch {
    return null;
  }
}

function threadSourceIcon(platform: string | undefined): ReactNode {
  const normalized = platform?.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "slack") {
    return <IconBrandSlack size={13} aria-hidden="true" />;
  }
  if (normalized === "telegram") {
    return <IconBrandTelegram size={13} aria-hidden="true" />;
  }
  return <IconWorld size={13} aria-hidden="true" />;
}

function DispatchChatsSection({
  onNavigate,
}: {
  onNavigate?: (() => void) | undefined;
}) {
  const t = useT();
  const chatFirstCopy = useMemo(() => createDispatchChatFirstCopy(t), [t]);
  const navigate = useNavigate();
  const location = useLocation();
  const [includeExternal, setIncludeExternal] = useState(false);
  const [historyPreferenceReady, setHistoryPreferenceReady] = useState(false);
  const {
    threads,
    activeThreadId,
    createThread,
    switchThread,
    renameThread,
    pinThread,
    archiveThread,
    isNewThread,
  } = useChatThreads(undefined, "dispatch", undefined, {
    autoCreate: false,
    includeExternal,
  });

  const localPathname = localDispatchPath(location.pathname);
  const displayedActiveThreadId =
    threadIdFromPath(localPathname) ??
    (localPathname === "/chat" ? null : activeThreadId);

  const history = useOwnershipChatHistory({
    getThreadUrl: (threadId) => appPath(chatThreadPath(threadId)),
    includeExternal,
    activeId: displayedActiveThreadId,
    localMineRows: ownDraftRows({
      threads,
      isNewThread,
      activeId: activeThreadId,
    }),
    mutations: { pin: pinThread, rename: renameThread, archive: archiveThread },
    onMutationFailed: () =>
      toast.error(t("dispatch.integrations.failedToSave")),
    decorateItem: (item, row) => {
      const source = "source" in row ? row.source : undefined;
      const sourceLabel = source?.platform
        ? source.platform[0].toUpperCase() + source.platform.slice(1)
        : undefined;
      const sourceIcon = threadSourceIcon(source?.platform);
      return {
        ...item,
        title: (
          <span
            className="flex min-w-0 items-center gap-1"
            title={
              sourceLabel ? `${sourceLabel}: ${item.titleText}` : item.titleText
            }
          >
            {sourceIcon ? (
              <span
                className="shrink-0 text-sidebar-foreground/55"
                aria-label={sourceLabel}
              >
                {sourceIcon}
              </span>
            ) : null}
            <span className="truncate">{item.title}</span>
          </span>
        ),
      };
    },
  });
  const listProps = {
    ...history.listProps,
    onDelete: async (threadId: string) => {
      const archived = await history.listProps.onDelete?.(threadId);
      if (archived && threadId === displayedActiveThreadId)
        await handleNewChat();
      return archived === true;
    },
  };
  useEffect(() => {
    setIncludeExternal(readChatHistoryIncludesExternal());
    setHistoryPreferenceReady(true);
  }, []);

  useEffect(() => {
    if (!historyPreferenceReady) return;
    writeChatHistoryIncludesExternal(includeExternal);
  }, [historyPreferenceReady, includeExternal]);

  function openThread(threadId: string, options?: { isNew?: boolean }) {
    switchThread(threadId);
    navigateWithAgentChatViewTransition(
      navigate,
      dispatchNavLinkTarget(
        options?.isNew ? "/chat" : chatThreadPath(threadId),
      ),
    );
    onNavigate?.();
    // The route selects persisted threads. Only /chat lacks an ID for the draft.
    if (!options?.isNew) return;
    window.requestAnimationFrame(() => {
      window.dispatchEvent(
        new CustomEvent("agent-chat:open-thread", {
          detail: { threadId, newThread: true },
        }),
      );
    });
  }

  async function handleNewChat() {
    const threadId = await createThread();
    if (threadId) openThread(threadId, { isNew: true });
  }

  const sourceToggle = (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-dispatch-chat-source-toggle
          aria-pressed={includeExternal}
          aria-label={
            includeExternal
              ? t("dispatch.sidebar.showLocalChats")
              : t("dispatch.sidebar.showAllChats")
          }
          onClick={() => setIncludeExternal((current) => !current)}
          className="flex size-6 items-center justify-center rounded-md text-sidebar-foreground/55 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {includeExternal ? (
            <IconWorld size={14} aria-hidden="true" />
          ) : (
            <IconDeviceDesktop size={14} aria-hidden="true" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        {includeExternal
          ? t("dispatch.sidebar.showLocalChats")
          : t("dispatch.sidebar.showAllChats")}
      </TooltipContent>
    </Tooltip>
  );

  return (
    <div className="min-w-0 space-y-0.5">
      <div className="flex justify-end px-2 pt-0.5">{sourceToggle}</div>
      <OwnershipChatHistoryRail
        sections={history.sections}
        listProps={listProps}
        activeId={displayedActiveThreadId}
        onSelect={(threadId) => openThread(threadId)}
        onNewChat={() => void handleNewChat()}
        railLabels={{
          newChat: t("dispatch.sidebar.newChat"),
        }}
        renameMaxLength={160}
        labels={{
          options: (item) =>
            t("dispatch.sidebar.chatOptions", {
              title: item.titleText ?? "",
            }),
          renameInput: (item) =>
            t("dispatch.sidebar.renameThread", {
              title: item.titleText ?? "",
            }),
          rename: t("dispatch.sidebar.renameChat"),
          pin: t("agentChat.contextXray.pin"),
          unpin: t("agentChat.contextXray.unpin"),
          delete: t("extensions.delete"),
        }}
        renderAdditionalRowActions={(item) => (
          <>
            <ChatHistoryMenuItem
              onSelect={() => {
                void writeClipboardText(item.id).then((copied) => {
                  toast[copied ? "success" : "error"](
                    copied
                      ? chatFirstCopy("sessionIdCopied")
                      : t("agentChat.recovery.copyFailed"),
                  );
                });
              }}
            >
              {chatFirstCopy("copySessionId")}
            </ChatHistoryMenuItem>
          </>
        )}
        className="min-w-0 px-2"
      />
    </div>
  );
}

function DispatchChatFirstNav({
  brandName,
  brandIcon,
  chatFirstEmbedded,
  collapsed,
  onCollapsedChange,
  onClose,
  onNavigate,
  apps,
  appLayout,
  appsStatus,
  appsError,
  activeAppId,
  onTogglePinned,
  onNewChat,
  onOpenApp,
  onRefreshApps,
  utilityLinks,
}: {
  brandName: ReactNode;
  brandIcon?: ReactNode;
  chatFirstEmbedded: boolean;
  collapsed: boolean;
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  onClose?: (() => void) | undefined;
  onNavigate?: (() => void) | undefined;
  apps: readonly ChatFirstAppItem[];
  appLayout?: ChatFirstAppLayoutPreference | undefined;
  appsStatus: WorkspaceAppsStatus;
  appsError?: string | null | undefined;
  activeAppId?: string | undefined;
  onTogglePinned?: ((appId: string) => void) | undefined;
  onNewChat?: (() => void) | undefined;
  onOpenApp?: ((app: ChatFirstAppItem) => void) | undefined;
  onRefreshApps?: (() => void) | undefined;
  utilityLinks?: readonly AccountMenuUtilityLink[] | undefined;
}) {
  const location = useLocation();
  const localPathname = localDispatchPath(location.pathname);
  const includeExternal = useChatHistoryIncludesExternal();
  const chats = useSidebarChats({
    routeThreadId: threadIdFromPath(localPathname),
    onNewChatRoute: localPathname === "/chat",
    navTarget: dispatchNavLinkTarget,
    includeExternal,
    onNavigate,
  });
  const appMarks = useChatAppMarks();
  return (
    <DispatchSidebar
      brandName={brandName}
      brandIcon={brandIcon}
      brandHref={dispatchNavLinkTarget("/chat")}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      onClose={onClose}
      chats={chats}
      chatAppMarks={
        appMarks.status === "ready" ? appMarks.marks : NO_CHAT_APP_MARKS
      }
      onNewChat={() => {
        onNewChat?.();
        void chats.newChat();
      }}
      onWatchChat={
        chatFirstEmbedded
          ? undefined
          : (chat) => {
              emitChatFirstSessionWatch({
                sessionId: chat.id,
                title: chat.title,
                kind: "agent-chat",
                sourceSessionId: chats.activeId ?? undefined,
              });
            }
      }
      apps={apps}
      appLayout={appLayout}
      appsStatus={appsStatus}
      appsError={appsError}
      activeAppId={activeAppId}
      onOpenApp={(app) => {
        onOpenApp?.(app);
        onNavigate?.();
      }}
      onTogglePinned={onTogglePinned}
      onRefreshApps={() => onRefreshApps?.()}
      navTarget={dispatchNavLinkTarget}
      notifications={
        <NotificationsBell
          pollMs={30_000}
          side={collapsed ? "right" : "top"}
          className="dispatch-side-bell"
        />
      }
      account={
        <DispatchOrgSwitcher
          compact
          utilityLinks={utilityLinks}
          className="dispatch-side-account"
        />
      }
    />
  );
}

/**
 * A Builder-managed workspace's organization is managed in Builder, so its
 * account menu offers no second organization to create.
 */
function DispatchOrgSwitcher({
  compact,
  className,
  utilityLinks,
}: {
  compact: boolean;
  className: string;
  utilityLinks: ComponentProps<typeof OrgSwitcher>["utilityLinks"] | undefined;
}) {
  const builderWorkspaceUrl = useBuilderWorkspaceUrl();
  return (
    <OrgSwitcher
      compact={compact}
      reserveSpace
      currentAppId="dispatch"
      className={className}
      hideCreateOrganization={Boolean(builderWorkspaceUrl)}
      {...(utilityLinks ? { utilityLinks } : {})}
    />
  );
}

export function NavContent({
  onNavigate,
  onClose,
  extensions,
  brandName = DISPATCH_SIDEBAR_LABEL,
  brandIcon,
  chatFirstMode = false,
  chatFirstEmbedded = false,
  collapsed = false,
  collapsible = false,
  onCollapsedChange,
  chatFirstAppLayout,
  onChatFirstTogglePinned,
  chatFirstApps = NO_CHAT_FIRST_APPS,
  chatFirstAppsStatus = "ready",
  chatFirstAppsError,
  chatFirstActiveAppId,
  onChatFirstNewChat,
  onChatFirstAppOpen,
  onChatFirstAppsRetry,
}: DispatchNavContentProps) {
  const t = useT();
  const links = extensions?.utilityLinks ?? [];
  const showDownload =
    typeof window !== "undefined" &&
    window.self === window.top &&
    !chatFirstEmbedded &&
    !isElectronEmbeddedSearch(window.location.search) &&
    new URLSearchParams(window.location.search).get("embedded") !== "1" &&
    !isPublicDispatchHost() &&
    !links.some((link) => link.href === DESKTOP_DOWNLOAD_URL);
  const utilityLinks = showDownload
    ? [
        ...links,
        {
          id: "download-desktop",
          label: t("agentPanel.downloadDesktop"),
          href: DESKTOP_DOWNLOAD_URL,
          external: true,
          icon: <IconDeviceDesktop />,
        },
      ]
    : links;
  if (chatFirstMode) {
    return (
      <DispatchChatFirstNav
        brandName={brandName}
        brandIcon={brandIcon}
        chatFirstEmbedded={chatFirstEmbedded}
        collapsed={collapsed}
        onCollapsedChange={collapsible ? onCollapsedChange : undefined}
        onClose={onClose}
        onNavigate={onNavigate}
        apps={chatFirstApps}
        appLayout={chatFirstAppLayout}
        appsStatus={chatFirstAppsStatus}
        appsError={chatFirstAppsError}
        activeAppId={chatFirstActiveAppId}
        onTogglePinned={onChatFirstTogglePinned}
        onNewChat={onChatFirstNewChat}
        onOpenApp={onChatFirstAppOpen}
        onRefreshApps={onChatFirstAppsRetry}
        utilityLinks={utilityLinks}
      />
    );
  }
  return (
    <DispatchStandardNav
      onNavigate={onNavigate}
      extensions={{ ...extensions, utilityLinks }}
      brandName={brandName}
      brandIcon={brandIcon}
      collapsed={collapsed}
      collapsible={collapsible}
      onCollapsedChange={onCollapsedChange}
    />
  );
}

function DispatchStandardNav({
  onNavigate,
  extensions,
  brandName,
  brandIcon,
  collapsed,
  collapsible,
  onCollapsedChange,
}: {
  onNavigate?: (() => void) | undefined;
  extensions?: DispatchExtensionConfig | undefined;
  brandName: ReactNode;
  brandIcon?: ReactNode;
  collapsed: boolean;
  collapsible: boolean;
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
}) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const localPathname = localDispatchPath(location.pathname);
  const extensionNavItems = extensions?.navItems ?? EMPTY_NAV_ITEMS;
  const primaryNavItems = [
    ...PRIMARY_NAV_ITEMS,
    ...navItemsForSection(extensionNavItems, "primary"),
  ];
  const navLabel = (item: DispatchNavItem) => {
    const key =
      item.id === "thread-debug"
        ? "threadDebug"
        : item.id === "workspace"
          ? "resources"
          : item.id;
    return t(`dispatch.nav.${key}`, { defaultValue: item.label });
  };

  const collapseButton = collapsible ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => onCollapsedChange?.(!collapsed)}
          aria-label={
            collapsed
              ? t("sidebar.expandSidebar")
              : t("sidebar.collapseSidebar")
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {collapsed ? (
            <IconLayoutSidebarLeftExpand className="h-4 w-4 rtl:-scale-x-100" />
          ) : (
            <IconLayoutSidebarLeftCollapse className="h-4 w-4 rtl:-scale-x-100" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        {collapsed ? t("sidebar.expandSidebar") : t("sidebar.collapseSidebar")}
      </TooltipContent>
    </Tooltip>
  ) : null;
  const feedbackButton = (
    <FeedbackButton variant={collapsed ? "icon" : "sidebar"} side="right" />
  );
  const renderNavItem = (item: DispatchNavItem) => {
    const Icon = item.icon;
    const itemMatchesLocalPath = navItemMatchesPath(item, localPathname);
    const label = navLabel(item);
    return (
      <li key={item.id}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to={dispatchNavLinkTarget(item.to)}
                onClick={(event) => {
                  if (
                    item.id === "chat" &&
                    localPathname !== "/chat" &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  ) {
                    event.preventDefault();
                    navigateWithAgentChatViewTransition(
                      navigate,
                      dispatchNavLinkTarget("/chat"),
                    );
                    onNavigate?.();
                    return;
                  }
                  onNavigate?.();
                }}
                aria-label={label}
                aria-current={itemMatchesLocalPath ? "page" : undefined}
                className={cn(
                  "flex size-9 items-center justify-center rounded-md text-sm",
                  itemMatchesLocalPath
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                {Icon ? (
                  <Icon size={16} className="shrink-0" />
                ) : (
                  <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ) : (
          <Link
            to={dispatchNavLinkTarget(item.to)}
            onClick={(event) => {
              if (
                item.id === "chat" &&
                localPathname !== "/chat" &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey
              ) {
                event.preventDefault();
                navigateWithAgentChatViewTransition(
                  navigate,
                  dispatchNavLinkTarget("/chat"),
                );
                onNavigate?.();
                return;
              }
              onNavigate?.();
            }}
            aria-current={itemMatchesLocalPath ? "page" : undefined}
            className={cn(
              "flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm",
              itemMatchesLocalPath
                ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            {Icon ? (
              <Icon size={16} className="shrink-0" />
            ) : (
              <span className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{label}</span>
          </Link>
        )}
        {!collapsed && item.id === "chat" && itemMatchesLocalPath ? (
          <DispatchChatsSection onNavigate={onNavigate} />
        ) : null}
      </li>
    );
  };

  const bottomNavigation = (
    <nav className={cn("py-1", collapsed ? "px-1.5" : "px-2")}>
      <ul
        className={cn(
          collapsed ? "flex flex-col items-center gap-1" : "space-y-0.5",
        )}
      >
        {BOTTOM_NAV_ITEMS.map(renderNavItem)}
        <li>
          <NotificationsBell
            pollMs={30_000}
            side={collapsible ? "right" : "top"}
            variant="sidebar"
            collapsed={collapsed}
          />
        </li>
      </ul>
    </nav>
  );
  return (
    <>
      <AppSidebarHeader
        brandName={brandName}
        brandIcon={brandIcon}
        appId="dispatch"
        brandHref={dispatchNavLinkTarget("/overview")}
        collapsed={collapsed}
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <nav className={cn("py-2", collapsed ? "px-1.5" : "px-2")}>
          <ul
            className={cn(
              collapsed ? "flex flex-col items-center gap-1" : "space-y-0.5",
            )}
          >
            {primaryNavItems.map(renderNavItem)}
          </ul>
        </nav>
      </div>
      <div className="mt-auto shrink-0" data-dispatch-sidebar-footer="standard">
        {bottomNavigation}
        <AppSidebarFooter
          collapsed={collapsed}
          collapsible={false}
          feedback={feedbackButton}
          orgSwitcher={
            <DispatchOrgSwitcher
              compact={collapsed}
              utilityLinks={extensions?.utilityLinks}
              className={cn(
                "!bg-transparent !text-foreground hover:!bg-accent/60 hover:!text-foreground",
                collapsed ? "!size-9 !p-0 [&>svg]:!size-4" : "min-w-0 flex-1",
              )}
            />
          }
          footerExtras={collapseButton}
        />
      </div>
    </>
  );
}

export function renderChatFirstAppSurfaceTab({
  registration,
  embedPath,
  loading,
  isMobileSurface,
  copy,
  placement = "main",
  onViewReaderChange,
  onChildRouteChange,
}: {
  registration: ChatFirstAppRegistration | null;
  embedPath: string;
  loading: boolean;
  isMobileSurface: boolean;
  copy: ChatFirstCopy;
  placement?: ChatFirstAppSurfacePlacement;
  onViewReaderChange?: (read: WorkspaceAppViewReader) => () => void;
  onChildRouteChange?: (path: string) => void;
}): ReactNode {
  if (!registration) {
    return (
      <ChatFirstAppPane
        app={null}
        status={loading ? "loading" : "unresolved"}
        renderEmbed={() => null}
        copy={copy}
      />
    );
  }
  if (!embedPath.startsWith("/")) {
    return (
      <ChatFirstAppPane
        app={{
          id: registration.id,
          name: registration.name ?? registration.id,
        }}
        status="error"
        errorMessage={copy("appUnavailable")}
        renderEmbed={() => null}
        copy={copy}
      />
    );
  }
  return (
    <WorkspaceAppFrame
      app={{
        id: registration.id,
        name: registration.name ?? registration.id,
        path: registration.path,
        homePath: registration.homePath,
        url: registration.url,
      }}
      embedPath={embedPath}
      claimBrowserTab
      onViewReaderChange={onViewReaderChange}
      onChildRouteChange={onChildRouteChange}
      chatSidebar={!isMobileSurface && placement === "main"}
      copy={copy}
    />
  );
}

export function Layout(props: DispatchLayoutProps) {
  return (
    <TooltipProvider>
      <DispatchLayout {...props} />
    </TooltipProvider>
  );
}

function DispatchLayout({
  children,
  extensions,
  agentPageHref,
  notice,
  brandName,
  brandIcon,
}: DispatchLayoutProps) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const pageTitle = useHeaderTitle();
  const headerActions = useHeaderActions();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobileSurface = useIsMobile();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const localPathname = localDispatchPath(location.pathname);
  const [electronEmbedded] = useState(() =>
    typeof window !== "undefined"
      ? isElectronEmbeddedSearch(window.location.search)
      : false,
  );
  const isChatRoute =
    localPathname === "/chat" || localPathname.startsWith("/chat/");
  const isRedesignedSettingsRoute = isRedesignedSettingsPath(
    location.pathname,
    useFeatureFlagState(SETTINGS_REDESIGN_FLAG.key),
  );
  const [sentNewChat, setSentNewChat] = useState<{
    locationKey: string;
    threadId: string;
    submitId: string;
  } | null>(null);
  const pathThreadId = threadIdFromPath(localPathname);
  const chatFirstSurfaceScope =
    pathThreadId ??
    (isChatRoute && sentNewChat?.locationKey === location.key
      ? sentNewChat.threadId
      : null) ??
    "new";
  const isWorkspaceAppRoute = shouldAutoCollapseDispatchSidebar(
    location.pathname,
  );
  const workspaceAppId = isWorkspaceAppRoute
    ? workspaceAppIdFromRoute(localPathname)
    : null;
  const workspaceAppRouteActive = Boolean(workspaceAppId);
  const isWorkspaceAppHostRoute =
    isWorkspaceAppRoute &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("embedded") === "1";
  const [chatFirstPreference, setChatFirstPreference] = useState(() =>
    readChatFirstMode(),
  );
  const chatFirstEmbedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("chatFirst") === "1";
  const chatFirstMode =
    extensions?.chatFirst === true || chatFirstPreference || chatFirstEmbedded;
  const chatFirstHasActiveChat = chatFirstSurfaceScope !== "new";
  const newChatLocationKey =
    chatFirstMode && isChatRoute && !pathThreadId ? location.key : null;
  useEffect(() => {
    if (newChatLocationKey === null) return;
    return subscribeAgentChatComposerSubmit((detail) => {
      if (detail.withdrawn) {
        setSentNewChat((current) =>
          current?.locationKey === newChatLocationKey &&
          current.submitId === detail.id
            ? null
            : current,
        );
        return;
      }
      const threadId = detail.threadId;
      if (!threadId) return;
      const draft = getChatFirstSurfaceTabsStore("new").getSnapshot();
      const draftApp = draft.tabs.find(
        (tab) =>
          tab.id ===
          visibleChatFirstSurfaceTabId(draft.tabs, draft.activeTabId),
      );
      if (
        draftApp?.kind === "app" &&
        draftApp.appId &&
        !firstTaggedAppId(detail.text)
      ) {
        recordChatAppMark(threadId, draftApp.appId).catch((error: unknown) => {
          console.error("[dispatch] could not record the chat's app", error);
        });
      }
      setSentNewChat((current) =>
        current?.locationKey === newChatLocationKey &&
        current.threadId === threadId &&
        current.submitId === detail.id
          ? current
          : { locationKey: newChatLocationKey, threadId, submitId: detail.id },
      );
    });
  }, [newChatLocationKey]);
  useEffect(() => {
    if (!pathThreadId) return;
    setSentNewChat((current) => (current ? null : current));
  }, [pathThreadId]);
  useEffect(() => {
    if (!electronEmbedded || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (isElectronEmbeddedSearch(url.search)) return;
    url.searchParams.set("electron", "1");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [electronEmbedded, location.pathname, location.search]);
  const { layout: chatFirstAppLayout, togglePinned: toggleChatFirstAppPinned } =
    useWorkspaceAppLayout({
      hydrate: chatFirstMode,
    });
  const chatFirstAppsQuery = useActionQuery<WorkspaceAppSummary[]>(
    "list-workspace-apps",
    { includeAgentCards: false, includeArchived: true },
    {
      enabled:
        shouldQueryChatFirstApps(isChatRoute, chatFirstMode) ||
        workspaceAppRouteActive,
    },
  );
  const chatFirstConnectedAppsQuery = useActionQuery<ConnectedAppSummary[]>(
    "list-connected-agents",
    {},
    { enabled: shouldQueryChatFirstApps(isChatRoute, chatFirstMode) },
  );
  const chatFirstBuiltinApps = useMemo(
    () =>
      filterBuiltInApps(
        chatFirstConnectedAppsQuery.data ?? [],
        chatFirstAppsQuery.data ?? [],
        { includeHiddenFromLaunchers: true },
      ),
    [chatFirstAppsQuery.data, chatFirstConnectedAppsQuery.data],
  );
  const chatFirstEnabledBuiltinAppIds = useMemo(
    () => chatFirstBuiltinApps.map((app) => app.id),
    [chatFirstBuiltinApps],
  );
  const chatFirstWorkspaceAppsLoading = chatFirstAppsQuery.isLoading;
  const chatFirstConnectedAppsLoading = chatFirstConnectedAppsQuery.isLoading;
  const chatFirstAppsFailed = chatFirstAppsQuery.isError;
  const chatFirstAppsError =
    chatFirstAppsQuery.error ?? chatFirstConnectedAppsQuery.error;
  const chatFirstAppsErrorQueryName =
    chatFirstAppsQuery.error != null
      ? "list-workspace-apps"
      : chatFirstConnectedAppsQuery.error != null
        ? "list-connected-agents"
        : undefined;
  const chatFirstWorkspaceAppsStatus = appListsStatus(
    chatFirstAppsQuery,
    chatFirstConnectedAppsQuery,
  );
  const chatFirstResolvableApps = useMemo(
    () =>
      mergeChatFirstWorkspaceApps(
        chatFirstAppsQuery.data,
        chatFirstEnabledBuiltinAppIds,
        chatFirstExternalApps(
          chatFirstConnectedAppsQuery.data ?? [],
          chatFirstAppsQuery.data ??
            (chatFirstAppsQuery.isError ? "unreadable" : "loading"),
        ),
      ).filter((app) => app.status !== "pending" && app.archived !== true),
    [
      chatFirstAppsQuery.data,
      chatFirstAppsQuery.isError,
      chatFirstConnectedAppsQuery.data,
      chatFirstEnabledBuiltinAppIds,
    ],
  );
  const chatFirstWorkspaceApps = useMemo(
    () =>
      chatFirstWorkspaceAppsStatus === "ready"
        ? chatFirstResolvableApps.filter(
            isWorkspaceAppVisibleInDefaultLaunchers,
          )
        : [],
    [chatFirstResolvableApps, chatFirstWorkspaceAppsStatus],
  );
  const chatFirstAppRegistrations = useMemo<ChatFirstAppRegistration[]>(() => {
    return chatFirstResolvableApps.map((app) => ({
      id: app.id,
      name: app.name,
      source: app.source ?? "workspace",
      path: app.path,
      url: app.url,
      homePath: app.homePath,
      enabled: true,
    }));
  }, [chatFirstResolvableApps]);
  const chatFirstAppItems = useMemo<ChatFirstAppItem[]>(
    () =>
      chatFirstWorkspaceApps.map((app) => ({
        id: app.id,
        name: app.name,
        source: app.source ?? "workspace",
        href: workspaceAppHref(app),
      })),
    [chatFirstWorkspaceApps],
  );
  const openChatFirstAppInPaneRef = useRef<
    ((app: ChatFirstAppItem) => boolean) | null
  >(null);
  const openChatFirstApp = useCallback(
    (app: ChatFirstAppItem) => {
      if (isDispatchWorkspaceAppId(app.id)) return;
      if (openChatFirstAppInPaneRef.current?.(app)) return;
      const registration = chatFirstAppRegistrations.find(
        (candidate) => candidate.id.toLowerCase() === app.id.toLowerCase(),
      );
      if (registration?.source === "builtin") {
        const directHref = workspaceAppDirectHref(
          registration,
          workspaceAppTargetPath(registration),
        );
        if (directHref) navigateToWorkspaceApp(directHref);
        return;
      }
      const hasWorkspaceRoute = Boolean(registration?.path?.trim());
      if (!hasWorkspaceRoute) {
        if (registration) {
          const directHref = workspaceAppDirectLaunchHref(registration);
          if (directHref) navigateToWorkspaceApp(directHref);
        }
        return;
      }
      const directHref =
        registration &&
        !isWorkspaceSsoApp(registration) &&
        isPathMountedWorkspaceApp(registration)
          ? workspaceAppDirectHref(
              registration,
              workspaceAppTargetPath(registration),
            )
          : null;
      if (directHref && shouldOpenWorkspaceAppInTopWindow()) {
        if (navigateToWorkspaceApp(directHref)) return;
      }
      void navigate(dispatchNavLinkTarget(workspaceAppRoute(app.id)));
    },
    [chatFirstAppRegistrations, navigate],
  );
  const chatHomeAppLauncher = useMemo<DispatchWorkspaceAppLauncher>(
    () => ({
      workspaceApps: chatFirstWorkspaceApps,
      workspaceAppsStatus: chatFirstWorkspaceAppsStatus,
      error: chatFirstAppsError,
      errorQueryName: chatFirstAppsErrorQueryName,
      openApp: openChatFirstApp,
      retry: () => {
        void chatFirstAppsQuery.refetch();
        void chatFirstConnectedAppsQuery.refetch();
      },
    }),
    [
      chatFirstAppsError,
      chatFirstAppsErrorQueryName,
      chatFirstAppsQuery.refetch,
      chatFirstConnectedAppsQuery.refetch,
      chatFirstWorkspaceApps,
      chatFirstWorkspaceAppsStatus,
      openChatFirstApp,
    ],
  );
  const chatFirstCopy = useMemo(() => createDispatchChatFirstCopy(t), [t]);
  const [chatFirstPane, setChatFirstPane] =
    useState<DispatchChatFirstPane | null>(null);
  const [pendingChatFirstPaneRestore, setPendingChatFirstPaneRestore] =
    useState<DispatchChatFirstPane | null>(null);
  const [chatFirstNotice, setChatFirstNotice] = useState<string | null>(null);
  const [chatColumnHidden, setChatColumnHidden] = useState(false);
  const [lastClosedPaneApp, setLastClosedPaneApp] = useState<{
    scope: string;
    appId: string;
  } | null>(null);
  const chatColumn = useChatColumnWidth();
  const chatAppMarks = useChatAppMarks();
  const chatFirstSessionWatch = useChatFirstSessionWatch();
  const chatFirstSurfaceTabs = useChatFirstSurfaceTabs(chatFirstSurfaceScope);
  const chatFirstSurfaceTabsStore = getChatFirstSurfaceTabsStore(
    chatFirstSurfaceScope,
  );
  const chatFirstAgentsQuery = useActionQuery<SearchAgentThreadsResult>(
    "search-agent-threads",
    { sourceId: "current", limit: 12 },
    {
      enabled:
        chatFirstMode &&
        isChatRoute &&
        chatFirstSurfaceTabs.activeTabId?.startsWith("agents:") === true,
    },
  );
  const chatFirstSurfacePanel = useChatFirstSurfacePanel(chatFirstSurfaceScope);
  const { setOpen: setChatFirstSurfacePanelOpen } = chatFirstSurfacePanel;
  const chatFirstSurfaceResize = useChatFirstSurfaceResize(
    chatFirstSurfaceScope,
  );
  const chatFirstPaneHydratedRef = useRef(false);
  const chatFirstSurfaceScopeRef = useRef(chatFirstSurfaceScope);
  chatFirstSurfaceScopeRef.current = chatFirstSurfaceScope;
  const pendingChatFirstOpenAppRef = useRef<ChatFirstOpenAppDetail | null>(
    null,
  );
  const provisionalChatFirstTabRef = useRef<{
    scope: string;
    appId: string;
    tabId: string;
  } | null>(null);
  const turnViewportLockRef = useRef(createTurnViewportLock());
  const workspaceAppChildTab = useWorkspaceAppChildBrowserTab();
  const previousChatFirstSurfaceScopeRef = useRef(chatFirstSurfaceScope);
  const previousChatFirstSurfaceTabCountRef = useRef<number | null>(null);
  const activeChatFirstSurfaceTab = useMemo(
    () =>
      chatFirstSurfaceTabs.tabs.find(
        (tab) => tab.id === chatFirstSurfaceTabs.activeTabId,
      ) ?? null,
    [chatFirstSurfaceTabs],
  );
  const visibleChatFirstSurfaceTabIdValue = visibleChatFirstSurfaceTabId(
    chatFirstSurfaceTabs.tabs,
    chatFirstSurfaceTabs.activeTabId,
  );
  const visibleChatFirstSurfaceTab = useMemo(
    () =>
      chatFirstSurfaceTabs.tabs.find(
        (tab) => tab.id === visibleChatFirstSurfaceTabIdValue,
      ) ?? null,
    [chatFirstSurfaceTabs.tabs, visibleChatFirstSurfaceTabIdValue],
  );
  const warmWorkspaceAppIds = useWarmWorkspaceAppIds(
    chatFirstSurfaceScope,
    visibleChatFirstSurfaceTab?.kind === "app"
      ? (visibleChatFirstSurfaceTab.appId ?? null)
      : null,
    chatFirstSurfaceTabs.tabs.flatMap((tab) =>
      tab.kind === "app" && tab.appId ? [tab.appId] : [],
    ),
  );
  const chatFirstViewReader = useRef<{
    tabId: string;
    scope: string;
    read: WorkspaceAppViewReader;
  } | null>(null);
  const visiblePaneTabId = visibleChatFirstSurfaceTabIdValue;
  const visiblePaneAppId =
    chatFirstMode &&
    isChatRoute &&
    chatFirstSurfacePanel.open &&
    visibleChatFirstSurfaceTab?.kind === "app"
      ? visibleChatFirstSurfaceTab.appId
      : undefined;
  const visiblePanePath = visiblePaneAppId
    ? visibleChatFirstSurfaceTab?.path
    : undefined;
  const visiblePaneView = visiblePaneAppId
    ? visibleChatFirstSurfaceTab?.view
    : undefined;
  const writeActivePaneContext = useCallback(
    (
      view: {
        path: string;
        origin?: string;
        childBrowserTabId?: string;
      } | null,
    ) =>
      writeClientAppState(
        `${CHAT_FIRST_PANE_CONTEXT_STATE_KEY}:${getBrowserTabId()}`,
        visiblePaneAppId
          ? {
              appId: visiblePaneAppId,
              path: view?.path ?? visiblePanePath ?? "/",
              ...(visiblePaneView ? { view: visiblePaneView } : {}),
              ...(view?.origin && view.childBrowserTabId
                ? {
                    origin: view.origin,
                    childBrowserTabId: view.childBrowserTabId,
                    observedAt: Date.now(),
                  }
                : {}),
            }
          : null,
        { keepalive: true },
      ).catch(() => {}),
    [visiblePaneAppId, visiblePanePath, visiblePaneView],
  );
  useEffect(() => {
    void writeActivePaneContext(null);
  }, [writeActivePaneContext]);
  const refreshActivePaneContext = useCallback(() => {
    const reader = chatFirstViewReader.current;
    if (!reader) return;
    void reader
      .read(AbortSignal.timeout(CHAT_FIRST_PANE_READ_TIMEOUT_MS))
      .then((view) => {
        if (view && chatFirstViewReader.current === reader) {
          return writeActivePaneContext(view);
        }
      })
      .catch(() => {});
  }, [writeActivePaneContext]);
  useEffect(() => {
    if (!visiblePaneAppId) return;
    const clearPagePane = () => {
      void writeClientAppState(
        `${CHAT_FIRST_PANE_CONTEXT_STATE_KEY}:${getBrowserTabId()}`,
        null,
        { keepalive: true },
      ).catch(() => {});
    };
    const refreshVisiblePane = () => {
      if (document.visibilityState === "visible") refreshActivePaneContext();
    };
    const refreshTimer = window.setInterval(
      refreshVisiblePane,
      CHAT_FIRST_PANE_BINDING_MAX_AGE_MS / 2,
    );
    document.addEventListener("visibilitychange", refreshVisiblePane);
    window.addEventListener("focus", refreshActivePaneContext);
    window.addEventListener("pageshow", refreshActivePaneContext);
    window.addEventListener("pagehide", clearPagePane);
    return () => {
      window.clearInterval(refreshTimer);
      document.removeEventListener("visibilitychange", refreshVisiblePane);
      window.removeEventListener("focus", refreshActivePaneContext);
      window.removeEventListener("pageshow", refreshActivePaneContext);
      window.removeEventListener("pagehide", clearPagePane);
    };
  }, [refreshActivePaneContext, visiblePaneAppId]);
  const registerChatFirstViewReader = useCallback(
    (read: WorkspaceAppViewReader) => {
      if (!visiblePaneTabId) return () => {};
      const reader = {
        tabId: visiblePaneTabId,
        scope: chatFirstSurfaceScope,
        read,
      };
      chatFirstViewReader.current = reader;
      refreshActivePaneContext();
      return () => {
        if (chatFirstViewReader.current === reader) {
          chatFirstViewReader.current = null;
        }
      };
    },
    [chatFirstSurfaceScope, refreshActivePaneContext, visiblePaneTabId],
  );
  const chatFirstAppTakesMain =
    chatFirstMode &&
    isChatRoute &&
    activeChatFirstSurfaceTab?.kind === "app" &&
    activeChatFirstSurfaceTab.placement === "main";
  const chatFirstAppSelected =
    chatFirstMode && activeChatFirstSurfaceTab?.kind === "app";
  const chatFirstActiveAppId = isWorkspaceAppRoute
    ? (workspaceAppIdFromRoute(localPathname) ?? undefined)
    : chatFirstAppSelected && activeChatFirstSurfaceTab?.kind === "app"
      ? activeChatFirstSurfaceTab.appId
      : undefined;
  const chatFirstAgentActivities = useMemo<ChatFirstAgentActivity[]>(
    () =>
      (chatFirstAgentsQuery.data?.threads ?? []).map((thread) => ({
        sessionId: thread.id,
        title:
          thread.title || chatFirstCopy("agentsTitle", { name: thread.id }),
        subtitle: thread.snippet || thread.preview || chatFirstCopy("session"),
        status: "recent",
        ...(thread.updatedAt ? { updatedAt: thread.updatedAt } : {}),
      })),
    [chatFirstAgentsQuery.data, chatFirstCopy],
  );
  const persistChatFirstPane = useCallback(
    (pane: DispatchChatFirstPane | null) => {
      setChatFirstPane(pane);
      void setClientAppState(CHAT_FIRST_PANE_STATE_KEY, pane).catch(() => {
        setChatFirstNotice(
          "The app pane opened locally, but its focus could not be synced.",
        );
      });
    },
    [],
  );
  useEffect(() => {
    if (!chatFirstMode || isChatRoute) return;
    persistChatFirstPane(null);
    closeChatFirstSessionWatch();
    chatFirstSurfaceTabsStore.closeAll();
  }, [
    chatFirstMode,
    chatFirstSurfaceTabsStore,
    isChatRoute,
    persistChatFirstPane,
  ]);
  const openChatFirstPane = useCallback(
    (
      pane: DispatchChatFirstPane,
      placement: ChatFirstAppSurfacePlacement = "side",
      provisional = false,
      beforeChat = false,
    ) => {
      if (placement === "side" && !chatFirstHasActiveChat && !beforeChat) {
        pendingChatFirstOpenAppRef.current = {
          app: pane.appId,
          ...(pane.path ? { path: pane.path } : {}),
          ...(pane.view ? { view: pane.view } : {}),
        };
        return;
      }
      setChatFirstNotice(null);
      closeChatFirstSessionWatch();
      if (!isChatRoute) {
        navigateWithAgentChatViewTransition(
          navigate,
          dispatchNavLinkTarget("/chat"),
        );
      }
      const app = chatFirstAppRegistrations.find(
        (candidate) => candidate.id === pane.appId,
      );
      const snapshot = chatFirstSurfaceTabsStore.getSnapshot();
      const existing = snapshot.tabs.find(
        (tab) => tab.kind === "app" && tab.appId === pane.appId,
      );
      const tabId = existing?.id ?? chatFirstSurfaceTabId("app", pane.appId);
      const earlier = provisionalChatFirstTabRef.current;
      provisionalChatFirstTabRef.current = null;
      if (
        earlier &&
        earlier.scope === chatFirstSurfaceScope &&
        earlier.tabId !== tabId &&
        snapshot.tabs.some((tab) => tab.id === earlier.tabId)
      ) {
        chatFirstSurfaceTabsStore.close(earlier.tabId);
      }
      if (provisional) {
        provisionalChatFirstTabRef.current = {
          scope: chatFirstSurfaceScope,
          appId: pane.appId,
          tabId,
        };
      }
      chatFirstSurfaceTabsStore.open({
        id: tabId,
        kind: "app",
        title: app?.name ?? pane.appId,
        appId: pane.appId,
        placement,
        ...(pane.path ? { path: pane.path } : {}),
        ...(pane.view ? { view: pane.view } : {}),
      });
      setChatFirstSurfacePanelOpen(true);
      persistChatFirstPane({ ...pane, placement });
    },
    [
      chatFirstAppRegistrations,
      chatFirstSurfaceScope,
      chatFirstSurfaceTabsStore,
      chatFirstHasActiveChat,
      persistChatFirstPane,
      isChatRoute,
      navigate,
      setChatFirstSurfacePanelOpen,
    ],
  );
  openChatFirstAppInPaneRef.current =
    chatFirstMode && isChatRoute
      ? (app) => {
          const builtin = chatFirstAppRegistrations.some(
            (candidate) =>
              candidate.id.toLowerCase() === app.id.toLowerCase() &&
              candidate.source === "builtin",
          );
          if (builtin) return false;
          const resolution = resolveDispatchChatFirstAppTarget(
            { app: app.id },
            chatFirstAppRegistrations,
            { currentOrigin: window.location.origin },
          );
          if (resolution.status !== "ready") return false;
          setChatColumnHidden(false);
          openChatFirstPane(
            resolution.target,
            chatFirstHasActiveChat ? "side" : "main",
            false,
            true,
          );
          return true;
        }
      : null;
  const openChatFirstSurface = useCallback(
    (kind: ChatFirstSurfaceKind) => {
      if (kind === "browser") {
        persistChatFirstPane(null);
        closeChatFirstSessionWatch();
        chatFirstSurfaceTabsStore.open({
          id: chatFirstSurfaceTabId("browser", "homepage"),
          kind: "browser",
          title: "Browser",
          url: "https://www.google.com/",
        });
        return;
      }
      if (kind !== "agents") return;
      persistChatFirstPane(null);
      closeChatFirstSessionWatch();
      chatFirstSurfaceTabsStore.open({
        id: chatFirstSurfaceTabId("agents", "activity"),
        kind: "agents",
        title: "Agents",
      });
    },
    [chatFirstSurfaceTabsStore, persistChatFirstPane],
  );
  const resolveChatFirstOpenBrowser = useCallback(
    (detail: ChatFirstOpenBrowserDetail) => {
      const resolution = resolveChatFirstBrowserTarget(detail);
      if (resolution.status === "unresolved") {
        setChatFirstNotice(
          chatFirstBrowserResolutionMessage(resolution.reason),
        );
        return;
      }
      if (resolution.target.openExternally && typeof window !== "undefined") {
        try {
          if (
            window.open(resolution.target.url, "_blank", "noopener,noreferrer")
          ) {
            return;
          }
        } catch (error) {
          console.warn(
            "[chat-first] external browser open failed; keeping link fallback",
            error,
          );
          // Fall through to the non-iframe browser pane below.
        }
      }
      persistChatFirstPane(null);
      closeChatFirstSessionWatch();
      setChatFirstNotice(null);
      chatFirstSurfaceTabsStore.open({
        id: chatFirstSurfaceTabId("browser", resolution.target.url),
        kind: "browser",
        title: resolution.target.title ?? "Browser",
        url: resolution.target.url,
      });
    },
    [chatFirstSurfaceTabsStore, persistChatFirstPane],
  );
  const resolveChatFirstOpenApp = useCallback(
    (detail: ChatFirstOpenAppDetail) => {
      const resolution = resolveDispatchChatFirstAppTarget(
        detail,
        chatFirstAppRegistrations,
        {
          currentOrigin:
            typeof window === "undefined" ? undefined : window.location.origin,
        },
      );
      if (resolution.status === "unresolved") {
        if (
          chatFirstWorkspaceAppsLoading ||
          (resolution.reason === "unknown-app" && chatFirstConnectedAppsLoading)
        ) {
          pendingChatFirstOpenAppRef.current = detail;
          return;
        }
        if (chatFirstConnectedAppsQuery.isError) {
          pendingChatFirstOpenAppRef.current = detail;
          return;
        }
        pendingChatFirstOpenAppRef.current = null;
        if (chatFirstAppsFailed) {
          setChatFirstNotice(
            "Workspace apps could not be loaded, so the requested app was not opened.",
          );
          return;
        }
        setChatFirstNotice(chatFirstResolutionMessage(resolution.reason));
        return;
      }
      pendingChatFirstOpenAppRef.current = null;
      if (isDispatchWorkspaceAppId(resolution.target.appId)) {
        turnViewportLockRef.current.clear();
        closeChatFirstSessionWatch();
        chatFirstSurfaceTabsStore.closeAll();
        setChatFirstSurfacePanelOpen(false);
        persistChatFirstPane(null);
        if (resolution.target.path) {
          navigateWithAgentChatViewTransition(
            navigate,
            dispatchNavLinkTarget(resolution.target.path),
          );
        }
        return;
      }
      const lockDecision = turnViewportLockRef.current.evaluate({
        appId: resolution.target.appId,
        focus: detail.focus,
        turnKey: detail.turnId,
      });
      if (!lockDecision.allowed) {
        return;
      }
      openChatFirstPane(resolution.target, "side", detail.optimistic === true);
    },
    [
      chatFirstAppRegistrations,
      chatFirstAppsFailed,
      chatFirstWorkspaceAppsLoading,
      chatFirstConnectedAppsLoading,
      chatFirstConnectedAppsQuery.isError,
      chatFirstSurfaceTabsStore,
      openChatFirstPane,
      navigate,
      persistChatFirstPane,
      setChatFirstSurfacePanelOpen,
    ],
  );
  const chatHomeHandoffActive = useAgentChatHomeHandoff({
    storageKey: "dispatch",
    activePath: localPathname,
    enabled: !isChatRoute,
  });
  const chatHandoffLinkOptions = {
    storageKey: "dispatch",
    isChatPath: (pathname: string) =>
      pathname === "/chat" || pathname.startsWith("/chat/"),
    requireActiveHandoff: true,
  };
  useAgentChatHomeHandoffLinks(chatHandoffLinkOptions);

  useEffect(() => {
    const handleModeChange = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled?: unknown }>).detail
        ?.enabled;
      setChatFirstPreference(enabled === true);
    };
    window.addEventListener(CHAT_FIRST_MODE_CHANGED_EVENT, handleModeChange);
    return () =>
      window.removeEventListener(
        CHAT_FIRST_MODE_CHANGED_EVENT,
        handleModeChange,
      );
  }, []);

  useEffect(() => {
    if (!chatFirstMode) {
      setChatFirstPane(null);
      closeChatFirstSessionWatch();
      chatFirstSurfaceTabsStore.closeAll();
      setChatFirstNotice(null);
      pendingChatFirstOpenAppRef.current = null;
      setPendingChatFirstPaneRestore(null);
      chatFirstPaneHydratedRef.current = false;
      return;
    }
    const unsubscribeApp = subscribeChatFirstOpenApp(resolveChatFirstOpenApp);
    const unsubscribeAppStart = subscribeChatFirstOpenAppStart(
      resolveChatFirstOpenApp,
    );
    const unsubscribeBrowser = subscribeChatFirstOpenBrowser(
      resolveChatFirstOpenBrowser,
    );
    return () => {
      unsubscribeApp();
      unsubscribeAppStart();
      unsubscribeBrowser();
    };
  }, [
    chatFirstMode,
    isChatRoute,
    chatFirstSurfaceTabsStore,
    resolveChatFirstOpenApp,
    resolveChatFirstOpenBrowser,
  ]);

  useEffect(() => {
    if (!chatFirstMode || !isChatRoute) return;
    const handleToolStart = (event: Event) => {
      const appId = delegatedAppFromToolStart(
        (event as CustomEvent<{ tool?: unknown; input?: unknown }>).detail,
      );
      if (!appId) return;
      const alreadyOpen = chatFirstSurfaceTabsStore
        .getSnapshot()
        .tabs.some((tab) => tab.kind === "app" && tab.appId === appId);
      if (alreadyOpen) return;
      const resolution = resolveDispatchChatFirstAppTarget(
        { app: appId },
        chatFirstAppRegistrations,
        typeof window === "undefined"
          ? {}
          : { currentOrigin: window.location.origin },
      );
      if (
        resolution.status !== "ready" ||
        isDispatchWorkspaceAppId(resolution.target.appId)
      ) {
        return;
      }
      const lockDecision = turnViewportLockRef.current.evaluate({
        appId: resolution.target.appId,
        focus: false,
      });
      if (!lockDecision.allowed) {
        return;
      }
      openChatFirstPane(resolution.target);
    };
    const handleTurnStart = (event: Event) => {
      const detail = (event as CustomEvent<{ turnId?: unknown } | undefined>)
        .detail;
      const turnId =
        typeof detail?.turnId === "string" ? detail.turnId : undefined;
      turnViewportLockRef.current.beginTurn(turnId);
    };
    window.addEventListener("agent-native:tool-start", handleToolStart);
    window.addEventListener("agent-native:turn-start", handleTurnStart);
    return () => {
      window.removeEventListener("agent-native:tool-start", handleToolStart);
      window.removeEventListener("agent-native:turn-start", handleTurnStart);
    };
  }, [
    chatFirstAppRegistrations,
    chatFirstMode,
    chatFirstSurfaceTabsStore,
    isChatRoute,
    openChatFirstPane,
  ]);

  useEffect(() => {
    if (
      !chatFirstMode ||
      !isChatRoute ||
      chatFirstSurfaceScope === "new" ||
      chatFirstPaneHydratedRef.current
    ) {
      return;
    }
    chatFirstPaneHydratedRef.current = true;
    if (chatFirstPane) return;
    const unreadable = () =>
      setChatFirstNotice(
        "The last app pane could not be restored from workspace state.",
      );
    const scope = chatFirstSurfaceScope;
    let active = true;
    let settled = false;
    void readClientAppState<unknown>(CHAT_FIRST_PANE_STATE_KEY)
      .then((value) => {
        settled = true;
        if (!active) return;
        const state = parsePersistedChatFirstPane(value);
        if (state.status === "restorable") {
          setPendingChatFirstPaneRestore(state.pane);
        } else if (state.status === "unreadable") {
          unreadable();
        }
      })
      .catch(() => {
        settled = true;
        if (active) unreadable();
      });
    return () => {
      active = false;
      if (!settled && chatFirstSurfaceScopeRef.current === scope) {
        chatFirstPaneHydratedRef.current = false;
      }
    };
  }, [chatFirstMode, chatFirstPane, chatFirstSurfaceScope, isChatRoute]);

  useEffect(() => {
    if (
      !chatFirstMode ||
      !isChatRoute ||
      chatFirstSurfaceScope === "new" ||
      !pendingChatFirstPaneRestore
    ) {
      return;
    }
    if (chatFirstPane) {
      setPendingChatFirstPaneRestore(null);
      return;
    }
    const resolution = resolveDispatchChatFirstAppTarget(
      {
        app: pendingChatFirstPaneRestore.appId,
        path: pendingChatFirstPaneRestore.path,
        view: pendingChatFirstPaneRestore.view,
      },
      chatFirstAppRegistrations,
      {
        currentOrigin:
          typeof window === "undefined" ? undefined : window.location.origin,
      },
    );
    if (resolution.status === "ready") {
      setPendingChatFirstPaneRestore(null);
      openChatFirstPane(
        resolution.target,
        pendingChatFirstPaneRestore.placement,
      );
      return;
    }
    if (
      chatFirstWorkspaceAppsLoading ||
      (resolution.status === "unresolved" &&
        resolution.reason === "unknown-app" &&
        chatFirstConnectedAppsLoading) ||
      chatFirstAppsFailed ||
      chatFirstConnectedAppsQuery.isError
    ) {
      return;
    }
    setPendingChatFirstPaneRestore(null);
  }, [
    chatFirstAppsFailed,
    chatFirstAppRegistrations,
    chatFirstWorkspaceAppsLoading,
    chatFirstConnectedAppsLoading,
    chatFirstConnectedAppsQuery.isError,
    chatFirstMode,
    chatFirstPane,
    isChatRoute,
    openChatFirstPane,
    pendingChatFirstPaneRestore,
  ]);

  const carriedChatFirstPaneRef = useRef<DispatchChatFirstPane | null>(null);
  const draftPaneClearedRef = useRef(false);
  useEffect(() => {
    if (draftPaneClearedRef.current) return;
    draftPaneClearedRef.current = true;
    if (chatFirstSurfaceScope === "new") chatFirstSurfaceTabsStore.closeAll();
  }, [chatFirstSurfaceScope, chatFirstSurfaceTabsStore]);

  useEffect(() => {
    if (previousChatFirstSurfaceScopeRef.current === chatFirstSurfaceScope) {
      return;
    }
    const chatGainedItsId = previousChatFirstSurfaceScopeRef.current === "new";
    previousChatFirstSurfaceScopeRef.current = chatFirstSurfaceScope;
    turnViewportLockRef.current.clear();
    persistChatFirstPane(null);
    setChatFirstNotice(null);
    if (!chatGainedItsId) pendingChatFirstOpenAppRef.current = null;
    setPendingChatFirstPaneRestore(null);
    chatFirstPaneHydratedRef.current = true;
    chatFirstSurfaceTabsStore.closeAll();
    setChatFirstSurfacePanelOpen(false);
    closeChatFirstSessionWatch();
    setChatColumnHidden(false);
    const carried = carriedChatFirstPaneRef.current;
    carriedChatFirstPaneRef.current = null;
    if (carried && chatFirstSurfaceScope === "new") {
      openChatFirstPane(carried, "side", false, true);
      return;
    }
    if (!chatGainedItsId) return;
    const draftTabs = getChatFirstSurfaceTabsStore("new");
    const draft = draftTabs.getSnapshot();
    const draftTabId = visibleChatFirstSurfaceTabId(
      draft.tabs,
      draft.activeTabId,
    );
    const draftApp = draft.tabs.find((tab) => tab.id === draftTabId);
    draftTabs.closeAll();
    if (draftApp?.kind === "app" && draftApp.appId) {
      openChatFirstPane({
        appId: draftApp.appId,
        ...(draftApp.path ? { path: draftApp.path } : {}),
        ...(draftApp.view ? { view: draftApp.view } : {}),
      });
    }
  }, [
    chatFirstSurfaceScope,
    chatFirstSurfaceTabsStore,
    openChatFirstPane,
    persistChatFirstPane,
    setChatFirstSurfacePanelOpen,
  ]);

  const chatAppOpenedForScopeRef = useRef<string | null>(null);
  const chatMarkedAppId =
    chatFirstMode &&
    isChatRoute &&
    chatFirstHasActiveChat &&
    chatAppMarks.status === "ready"
      ? (chatAppMarks.marks.get(chatFirstSurfaceScope) ?? null)
      : null;
  useEffect(() => {
    if (!chatFirstHasActiveChat) {
      chatAppOpenedForScopeRef.current = null;
      return;
    }
    if (!chatMarkedAppId) return;
    if (chatAppOpenedForScopeRef.current === chatFirstSurfaceScope) return;
    chatAppOpenedForScopeRef.current = chatFirstSurfaceScope;
    if (chatFirstSurfaceTabsStore.getSnapshot().tabs.length > 0) return;
    openChatFirstPane({ appId: chatMarkedAppId });
  }, [
    chatFirstHasActiveChat,
    chatFirstSurfaceScope,
    chatFirstSurfaceTabsStore,
    chatMarkedAppId,
    openChatFirstPane,
  ]);

  useEffect(() => {
    const tabCount = chatFirstSurfaceTabs.tabs.length;
    const previousTabCount = previousChatFirstSurfaceTabCountRef.current;
    if (!chatFirstMode) {
      setChatFirstSurfacePanelOpen(false);
    } else if (
      tabCount > 0 &&
      (previousTabCount === null || previousTabCount === 0)
    ) {
      setChatFirstSurfacePanelOpen(true);
    } else if (
      tabCount === 0 &&
      previousTabCount !== null &&
      previousTabCount > 0
    ) {
      setChatFirstSurfacePanelOpen(false);
    }
    previousChatFirstSurfaceTabCountRef.current = tabCount;
  }, [
    chatFirstMode,
    chatFirstHasActiveChat,
    setChatFirstSurfacePanelOpen,
    chatFirstSurfaceTabs.tabs.length,
    isChatRoute,
  ]);

  useEffect(() => {
    const activeTab = activeChatFirstSurfaceTab;
    if (
      activeTab?.kind === "side-chat" &&
      activeTab.session &&
      !chatFirstSessionWatch.target
    ) {
      emitChatFirstSessionWatch(activeTab.session);
    }
  }, [activeChatFirstSurfaceTab, chatFirstSessionWatch.target]);

  useEffect(() => {
    const pending = pendingChatFirstOpenAppRef.current;
    if (!pending) return;
    resolveChatFirstOpenApp(pending);
  }, [
    chatFirstAppsQuery.data,
    chatFirstAppsFailed,
    chatFirstWorkspaceAppsLoading,
    chatFirstConnectedAppsLoading,
    chatFirstConnectedAppsQuery.data,
    chatFirstConnectedAppsQuery.isError,
    resolveChatFirstOpenApp,
  ]);

  const prefetchChatFirstEmbedSession = usePrefetchChatFirstEmbedSession();
  const chatFirstRouteSendRef = useRef<{ seq: number; id: string | null }>({
    seq: 0,
    id: null,
  });
  const chatFirstRoutedPaneRef = useRef<{
    seq: number;
    chat: string | null;
    sentPane: string;
    pane: DispatchChatFirstPane;
  } | null>(null);
  useEffect(() => {
    if (!chatFirstMode || !isChatRoute) return;
    const cancelPendingRoute = (event: Event) => {
      const detail = (event as CustomEvent<{ tool?: unknown } | null>).detail;
      if (detail?.tool !== "open_app" && detail?.tool !== "open-app") return;
      const current = chatFirstRouteSendRef.current;
      chatFirstRouteSendRef.current = { seq: current.seq + 1, id: null };
      chatFirstRoutedPaneRef.current = null;
    };
    window.addEventListener("agent-native:tool-start", cancelPendingRoute);
    return () =>
      window.removeEventListener("agent-native:tool-start", cancelPendingRoute);
  }, [chatFirstMode, isChatRoute]);
  const chatFirstRouteLatest = {
    onChatRoute: chatFirstMode && isChatRoute,
    scope: chatFirstSurfaceScope,
    tabsStore: chatFirstSurfaceTabsStore,
    shownAppId: visiblePaneAppId ?? null,
    visiblePaneTabId,
    openPath: visiblePanePath,
    registrations: chatFirstAppRegistrations,
    openPane: openChatFirstPane,
    prefetch: prefetchChatFirstEmbedSession,
  };
  const chatFirstRouteLatestRef = useRef(chatFirstRouteLatest);
  chatFirstRouteLatestRef.current = chatFirstRouteLatest;
  const applyChatFirstRoutedPane = useCallback(() => {
    const routed = chatFirstRoutedPaneRef.current;
    if (!routed) return;
    const now = chatFirstRouteLatestRef.current;
    if (now.onChatRoute && now.scope === "new") return;
    chatFirstRoutedPaneRef.current = null;
    if (
      !now.onChatRoute ||
      routed.seq !== chatFirstRouteSendRef.current.seq ||
      (routed.chat !== null && routed.chat !== now.scope) ||
      chatFirstPaneSignature(now.tabsStore.getSnapshot()) !== routed.sentPane
    ) {
      return;
    }
    now.openPane(routed.pane, "side", true);
  }, []);
  useEffect(() => {
    applyChatFirstRoutedPane();
  }, [applyChatFirstRoutedPane, chatFirstSurfaceScope, isChatRoute]);
  useEffect(() => {
    if (!chatFirstMode || !isChatRoute) return;
    return subscribeAgentChatComposerSubmit((detail) => {
      const current = chatFirstRouteSendRef.current;
      if (detail.withdrawn) {
        if (detail.id === current.id) {
          chatFirstRouteSendRef.current = { seq: current.seq + 1, id: null };
          chatFirstRoutedPaneRef.current = null;
        }
        return;
      }
      const sent = chatFirstRouteLatestRef.current;
      const chat =
        detail.threadId ?? (sent.scope === "new" ? null : sent.scope);
      if (sent.scope !== "new" && chat !== sent.scope) return;
      const seq = current.seq + 1;
      chatFirstRouteSendRef.current = { seq, id: detail.id };
      chatFirstRoutedPaneRef.current = null;
      provisionalChatFirstTabRef.current = null;
      turnViewportLockRef.current.beginTurn(`submit:${seq}`);
      if (detail.queued) return;
      const sentPane = chatFirstPaneSignature(sent.tabsStore.getSnapshot());
      const started = performance.now();
      const reader = chatFirstViewReader.current;
      const route = async () => {
        const liveView =
          reader &&
          reader.tabId === sent.visiblePaneTabId &&
          reader.scope === sent.scope
            ? await reader
                .read(AbortSignal.timeout(CHAT_FIRST_PANE_READ_TIMEOUT_MS))
                // coercion-ok: An unavailable live read leaves only the registered route as context.
                .catch(() => null)
            : null;
        const latest = chatFirstRouteLatestRef.current;
        const validView =
          liveView &&
          chatFirstViewReader.current === reader &&
          latest.scope === sent.scope &&
          latest.visiblePaneTabId === sent.visiblePaneTabId
            ? liveView
            : null;
        const openPath = validView?.path ?? sent.openPath;
        if (validView) void writeActivePaneContext(validView);
        return callAction(
          "route-app-intent",
          {
            text: detail.text.slice(0, 4000),
            ...(sent.shownAppId ? { openApp: sent.shownAppId } : {}),
            ...(openPath ? { openPath } : {}),
            ...(validView?.selectedText
              ? { selection: validView.selectedText }
              : {}),
            ...(detail.previousTurn
              ? { previousTurn: detail.previousTurn }
              : {}),
          },
          { timeoutMs: CHAT_FIRST_ROUTE_TIMEOUT_MS },
        );
      };
      void route()
        .then(
          (result) => result as ChatFirstAppRouteAnswer,
          (error: unknown): ChatFirstAppRouteAnswer | "timeout" =>
            (error as { timedOut?: unknown } | null)?.timedOut === true
              ? "timeout"
              : { status: "failed", reason: "route_call_rejected" },
        )
        .then((answer) => {
          const now = chatFirstRouteLatestRef.current;
          const leftChat =
            !now.onChatRoute ||
            (now.scope === "new"
              ? sent.scope !== "new"
              : chat !== null && now.scope !== chat);
          const stale =
            seq !== chatFirstRouteSendRef.current.seq ||
            leftChat ||
            chatFirstPaneSignature(now.tabsStore.getSnapshot()) !== sentPane;
          const plan = planChatFirstAppRoute({
            answer,
            installedApp: (app, object) => {
              const objectPath = object?.objectId?.startsWith("/")
                ? object.objectId
                : undefined;
              const resolution = resolveDispatchChatFirstAppTarget(
                {
                  app,
                  ...(object?.url ? { url: object.url } : {}),
                  ...(!object?.url && objectPath ? { path: objectPath } : {}),
                },
                now.registrations,
                { currentOrigin: window.location.origin },
              );
              return resolution.status === "ready" ? resolution.target : null;
            },
            isDispatchApp: isDispatchWorkspaceAppId,
            shownAppId: now.shownAppId,
            stale,
          });
          console.info("[chat-first-route]", {
            route:
              answer !== "timeout" && answer.status === "ok"
                ? answer.app
                : "unrouted",
            outcome: answer === "timeout" ? "timeout" : answer.status,
            plan:
              plan.kind === "skip"
                ? plan
                : { kind: plan.kind, target: { appId: plan.target.appId } },
            latencyMs: Math.round(performance.now() - started),
            ...(answer !== "timeout" && answer.latencyMs !== undefined
              ? { hostedLatencyMs: answer.latencyMs }
              : {}),
          } satisfies ChatFirstAppRouteRecord);
          if (plan.kind === "skip") return;
          const pane: DispatchChatFirstPane = plan.target;
          const registration = now.registrations.find(
            (candidate) => candidate.id === pane.appId,
          );
          if (registration) {
            now.prefetch(
              {
                id: registration.id,
                name: registration.name ?? registration.id,
                path: registration.path ?? null,
                homePath: registration.homePath ?? null,
                url: registration.url ?? null,
              },
              pane.path ?? registration.path ?? "/",
            );
          }
          if (plan.kind !== "open") return;
          chatFirstRoutedPaneRef.current = { seq, chat, sentPane, pane };
          applyChatFirstRoutedPane();
        });
    });
  }, [
    applyChatFirstRoutedPane,
    chatFirstMode,
    isChatRoute,
    writeActivePaneContext,
  ]);

  useEffect(() => {
    const target = chatFirstSessionWatch.target;
    if (!target || !chatFirstMode || !isChatRoute) return;
    setChatFirstPane(null);
    chatFirstSurfaceTabsStore.open({
      id: chatFirstSurfaceTabId("side-chat", target.sessionId),
      kind: "side-chat",
      title: target.title ? `Watch · ${target.title}` : "Watched session",
      session: target,
    });
  }, [
    chatFirstMode,
    chatFirstSessionWatch.target,
    chatFirstSurfaceTabsStore,
    isChatRoute,
  ]);

  useEffect(() => {
    if (!isWorkspaceAppRoute) return;
    setSidebarCollapsed(true);
  }, [isWorkspaceAppRoute, localPathname]);

  useEffect(() => {
    if (!workspaceAppRouteActive && !chatFirstAppTakesMain) return;

    const handleWorkspaceAppMessage = (event: MessageEvent) => {
      if (event.data?.type !== "agentNative.toggleSidebar") return;
      const frame = [
        ...document.querySelectorAll<HTMLIFrameElement>(
          "[data-dispatch-workspace-app-frame]",
        ),
      ].find(
        (candidate) =>
          candidate
            .closest("[data-dispatch-workspace-app-cache-entry]")
            ?.getAttribute("aria-hidden") !== "true" &&
          candidate
            .closest("[data-chat-first-surface-content]")
            ?.getAttribute("aria-hidden") !== "true",
      );
      if (!(frame instanceof HTMLIFrameElement)) return;
      if (event.source !== frame.contentWindow) return;

      const open = event.data.data?.open;
      const focus = event.data.data?.focus === true;
      if (open === true) {
        window.dispatchEvent(
          focus
            ? new CustomEvent("agent-panel:open", {
                detail: { focus: true },
              })
            : new Event("agent-panel:open"),
        );
      } else if (open === false) {
        window.dispatchEvent(new Event("agent-panel:close"));
      } else {
        window.dispatchEvent(
          focus
            ? new CustomEvent("agent-panel:toggle", {
                detail: { focus: true },
              })
            : new Event("agent-panel:toggle"),
        );
      }
    };

    window.addEventListener("message", handleWorkspaceAppMessage);
    return () =>
      window.removeEventListener("message", handleWorkspaceAppMessage);
  }, [chatFirstAppTakesMain, workspaceAppRouteActive]);

  useEffect(() => {
    if (typeof window === "undefined" || isWorkspaceAppHostRoute) return;
    try {
      window.localStorage.setItem(
        SIDEBAR_COLLAPSE_KEY,
        sidebarCollapsed ? "1" : "0",
      );
    } catch {
      // Ignore storage failures; the in-memory preference still works.
    }
  }, [isWorkspaceAppHostRoute, sidebarCollapsed]);

  const activateChatFirstSurfaceTab = useCallback(
    (tab: (typeof chatFirstSurfaceTabs.tabs)[number]) => {
      chatFirstSurfaceTabsStore.activate(tab.id);
      if (tab.kind === "app" && tab.appId) {
        closeChatFirstSessionWatch();
        persistChatFirstPane({
          appId: tab.appId,
          placement: tab.placement,
          ...(tab.path ? { path: tab.path } : {}),
          ...(tab.view ? { view: tab.view } : {}),
        });
        return;
      }
      if (tab.kind === "browser" && tab.url) {
        persistChatFirstPane(null);
        closeChatFirstSessionWatch();
        return;
      }
      if (tab.kind === "side-chat" && tab.session) {
        persistChatFirstPane(null);
        emitChatFirstSessionWatch(tab.session);
        return;
      }
      if (tab.kind === "agents") {
        persistChatFirstPane(null);
        closeChatFirstSessionWatch();
      }
    },
    [
      chatFirstSurfaceTabs.tabs,
      chatFirstSurfaceTabsStore,
      persistChatFirstPane,
    ],
  );

  const closeChatFirstSurfaceTab = useCallback(
    (tab: (typeof chatFirstSurfaceTabs.tabs)[number]) => {
      const isActive = chatFirstSurfaceTabs.activeTabId === tab.id;
      if (tab.kind === "app" && isActive) persistChatFirstPane(null);
      if (tab.kind === "side-chat" && isActive) {
        closeChatFirstSessionWatch();
      }
      chatFirstSurfaceTabsStore.close(tab.id);
    },
    [chatFirstSurfaceTabs, chatFirstSurfaceTabsStore, persistChatFirstPane],
  );

  const closeAllChatFirstSurfaceTabs = useCallback(() => {
    persistChatFirstPane(null);
    closeChatFirstSessionWatch();
    chatFirstSurfaceTabsStore.closeAll();
  }, [chatFirstSurfaceTabsStore, persistChatFirstPane]);

  const renderChatFirstWatchChat = useCallback(
    (target: ChatFirstSessionReference) => (
      <AgentChatSurface
        mode="page"
        className="h-full min-h-0 w-full"
        defaultMode="chat"
        storageKey={`dispatch-session-watch:${target.sessionId}`}
        restoreActiveThread={false}
        threadUrlSync={{
          routeThreadId: target.sessionId,
          getPath: chatThreadPath,
          navigate: () => undefined,
        }}
        showHeader={false}
        showTabBar={false}
        showPageNewChatButton={false}
        chatOnly
        dynamicSuggestions={false}
        suggestions={[]}
        suppressInlineOpenApp={chatFirstMode}
        emptyStateDisplay="hidden"
        composerPlaceholder={t(
          "dispatch.pages.chatFirstSessionMessagePlaceholder",
        )}
      />
    ),
    [chatFirstMode, t],
  );

  const renderChatFirstSurfaceTab = useCallback(
    (tab: ChatFirstSurfaceTab) => {
      if (tab.kind === "app") {
        const registration = tab.appId
          ? (chatFirstAppRegistrations.find(
              (candidate) => candidate.id === tab.appId,
            ) ?? null)
          : null;
        return renderChatFirstAppSurfaceTab({
          registration,
          ...(tab.id === visiblePaneTabId && visiblePaneAppId
            ? {
                onViewReaderChange: registerChatFirstViewReader,
                onChildRouteChange: refreshActivePaneContext,
              }
            : {}),
          embedPath: tab.path ?? registration?.path ?? "/",
          placement: tab.placement ?? "main",
          loading:
            !registration &&
            (chatFirstWorkspaceAppsLoading || chatFirstConnectedAppsLoading),
          isMobileSurface,
          copy: chatFirstCopy,
        });
      }
      if (tab.kind === "browser" && tab.url) {
        return (
          <ChatFirstBrowserPane
            url={tab.url}
            title={tab.title}
            onClose={() => closeChatFirstSurfaceTab(tab)}
            renderEmbed={({ url, title, key }: ChatFirstEmbedTarget) => (
              <iframe
                key={key}
                src={url}
                title={title ?? chatFirstCopy("browserPage")}
                referrerPolicy="no-referrer"
                allow="clipboard-read; clipboard-write; fullscreen"
                className="h-full w-full border-0 bg-background"
              />
            )}
            copy={chatFirstCopy}
          />
        );
      }
      if (tab.kind === "side-chat") {
        const target =
          tab.session ??
          (tab.id === chatFirstSurfaceTabs.activeTabId
            ? chatFirstSessionWatch.target
            : null);
        return target ? (
          <ChatFirstSessionWatchPane
            target={target}
            onClose={() => closeChatFirstSurfaceTab(tab)}
            renderChat={renderChatFirstWatchChat}
            copy={chatFirstCopy}
          />
        ) : null;
      }
      if (tab.kind === "agents") {
        return (
          <ChatFirstAgentsPane
            activities={chatFirstAgentActivities}
            loading={chatFirstAgentsQuery.isLoading}
            error={
              chatFirstAgentsQuery.isError
                ? chatFirstAgentsQuery.error.message
                : null
            }
            onRefresh={() => void chatFirstAgentsQuery.refetch()}
            onWatch={(activity) =>
              emitChatFirstSessionWatch({
                sessionId: activity.sessionId,
                title: activity.title,
                kind: "agent-chat",
                ...(activity.goalId ? { goalId: activity.goalId } : {}),
              })
            }
            copy={chatFirstCopy}
          />
        );
      }
      return null;
    },
    [
      chatFirstAgentActivities,
      chatFirstAgentsQuery.error,
      chatFirstAgentsQuery.isError,
      chatFirstAgentsQuery.isLoading,
      chatFirstWorkspaceAppsLoading,
      chatFirstConnectedAppsLoading,
      chatFirstCopy,
      chatFirstSessionWatch.target,
      chatFirstSurfaceTabs.activeTabId,
      chatFirstAppRegistrations,
      closeChatFirstSurfaceTab,
      isMobileSurface,
      renderChatFirstWatchChat,
      registerChatFirstViewReader,
      refreshActivePaneContext,
      visiblePaneAppId,
      visiblePaneTabId,
    ],
  );

  const chatFirstSurfaceTabsBar =
    visibleChatFirstSurfaceTab?.kind === "app" ? null : (
      <ChatFirstSurfaceTabs
        tabs={chatFirstSurfaceTabs.tabs}
        activeTabId={visibleChatFirstSurfaceTabIdValue}
        onActivate={activateChatFirstSurfaceTab}
        onClose={closeChatFirstSurfaceTab}
        onCloseOthers={(tab) => {
          activateChatFirstSurfaceTab(tab);
          chatFirstSurfaceTabsStore.closeOthers(tab.id);
        }}
        onCloseToRight={(tab) => {
          const targetIndex = chatFirstSurfaceTabs.tabs.findIndex(
            (candidate) => candidate.id === tab.id,
          );
          const activeIndex = chatFirstSurfaceTabs.tabs.findIndex(
            (candidate) => candidate.id === chatFirstSurfaceTabs.activeTabId,
          );
          if (activeIndex > targetIndex) activateChatFirstSurfaceTab(tab);
          chatFirstSurfaceTabsStore.closeToRight(tab.id);
        }}
        onCloseAll={closeAllChatFirstSurfaceTabs}
        onOpenSurface={openChatFirstSurface}
        apps={chatFirstAppItems}
        onOpenApp={(app) => openChatFirstPane({ appId: app.id }, "side")}
        renderAppIcon={(app) => (
          <AppIcon
            id={app.id}
            name={app.name}
            size="sm"
            className="size-7 rounded-lg"
          />
        )}
        copy={chatFirstCopy}
      />
    );
  const chatFirstSurfaceContent =
    chatFirstSurfaceTabs.tabs.length > 0 ? (
      <ChatFirstSurfaceContent
        tabs={chatFirstSurfaceTabs.tabs.filter(
          (tab) =>
            tab.kind !== "app" ||
            (tab.appId !== undefined &&
              warmWorkspaceAppIds.includes(tab.appId)),
        )}
        activeTabId={visibleChatFirstSurfaceTabIdValue}
        renderTab={renderChatFirstSurfaceTab}
      />
    ) : null;
  const chatPaneShown =
    chatFirstMode &&
    chatFirstSurfacePanel.open &&
    chatFirstSurfaceTabs.tabs.length > 0;
  const chatPaneAppTab =
    chatPaneShown && visibleChatFirstSurfaceTab?.kind === "app"
      ? visibleChatFirstSurfaceTab
      : null;
  const chatPaneAppFor = (appId: string): ChatPaneApp => {
    const app = chatFirstResolvableApps.find(
      (candidate) => candidate.id.toLowerCase() === appId.toLowerCase(),
    );
    return { id: app?.id ?? appId, name: app?.name ?? appId, icon: app?.icon };
  };
  const chatPaneApp = chatPaneAppTab?.appId
    ? chatPaneAppFor(chatPaneAppTab.appId)
    : null;
  const chatPaneAppSummary = chatPaneApp
    ? chatFirstResolvableApps.find((app) => app.id === chatPaneApp.id)
    : undefined;
  const reopenAppId =
    chatPaneShown || !chatFirstHasActiveChat
      ? null
      : lastClosedPaneApp?.scope === chatFirstSurfaceScope
        ? lastClosedPaneApp.appId
        : chatAppMarks.status === "ready"
          ? (chatAppMarks.marks.get(chatFirstSurfaceScope) ?? null)
          : null;
  const startChatInPlace = () => {
    carriedChatFirstPaneRef.current = chatPaneAppTab?.appId
      ? {
          appId: chatPaneAppTab.appId,
          ...(chatPaneAppTab.path ? { path: chatPaneAppTab.path } : {}),
          ...(chatPaneAppTab.view ? { view: chatPaneAppTab.view } : {}),
        }
      : null;
    if (!carriedChatFirstPaneRef.current) {
      closeChatFirstSessionWatch();
      chatFirstSurfaceTabsStore.closeAll();
      setChatFirstSurfacePanelOpen(false);
    }
    navigateWithAgentChatViewTransition(
      navigate,
      dispatchNavLinkTarget("/chat"),
    );
  };
  const closeChatPaneApp = () => {
    if (chatPaneAppTab?.appId) {
      setLastClosedPaneApp({
        scope: chatFirstSurfaceScope,
        appId: chatPaneAppTab.appId,
      });
      closeChatFirstSurfaceTab(chatPaneAppTab);
    }
    setChatColumnHidden(false);
  };

  if (CHROMELESS_PATHS.some((path) => localPathname === path)) {
    return <>{children}</>;
  }

  if (electronEmbedded) {
    return (
      <DispatchExtensionsContext.Provider value={extensions}>
        <DispatchWorkspaceAppLauncherContext.Provider
          value={chatHomeAppLauncher}
        >
          <HeaderActionsProvider>
            <div
              data-dispatch-electron-control-plane
              className="flex h-screen w-full overflow-hidden bg-background"
            >
              <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
                <Header showAgentToggle={false} />
                {notice}
                <WorkspaceAppLayoutNotice />
                <InvitationBanner />
                <main className="relative flex min-h-0 flex-1 overflow-hidden">
                  <div className="min-w-0 flex-1 overflow-y-auto">
                    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6">
                      {children}
                    </div>
                  </div>
                  {isChatRoute &&
                  chatFirstMode &&
                  chatFirstHasActiveChat &&
                  chatFirstSurfacePanel.open ? (
                    <ChatFirstSurfacePanel
                      width={chatFirstSurfaceResize.width}
                      onResizePointerDown={chatFirstSurfaceResize.onPointerDown}
                      copy={chatFirstCopy}
                    >
                      {chatFirstSurfaceTabsBar}
                      {chatFirstSurfaceContent}
                    </ChatFirstSurfacePanel>
                  ) : null}
                  {isChatRoute && chatFirstMode && chatFirstHasActiveChat ? (
                    <ChatFirstSurfacePanelToggle
                      open={chatFirstSurfacePanel.open}
                      onToggle={chatFirstSurfacePanel.toggle}
                      className={CHAT_FIRST_SURFACE_PANEL_TOGGLE_CLASS_NAME}
                    />
                  ) : null}
                </main>
              </div>
            </div>
          </HeaderActionsProvider>
        </DispatchWorkspaceAppLauncherContext.Provider>
      </DispatchExtensionsContext.Provider>
    );
  }

  if (isWorkspaceAppHostRoute) {
    return (
      <DispatchExtensionsContext.Provider value={extensions}>
        <HeaderActionsProvider>
          <div
            data-dispatch-workspace-app-chrome-less
            className="h-screen w-full overflow-hidden bg-background"
          >
            {children}
          </div>
        </HeaderActionsProvider>
      </DispatchExtensionsContext.Provider>
    );
  }

  const showAgentControls =
    !isChatRoute &&
    !isRedesignedSettingsRoute &&
    !pageOwnsToolbar(localPathname);
  function openAskAgentFullscreen() {
    focusAgentChat();
    navigateWithAgentChatViewTransition(
      navigate,
      dispatchNavLinkTarget("/chat"),
    );
  }
  function openRunThread(threadId: string, run: AgentRun) {
    void navigate("/chat", {
      state: {
        dispatchThread: {
          id: `${Date.now()}-${threadId}`,
          threadId,
          ...getDispatchRunThreadContext(threadId, run),
        },
      },
    });
  }
  const sidebarSuggestions = [
    t("dispatch.sidebar.suggestionBuildApp"),
    t("dispatch.sidebar.suggestionRouteSlack"),
    t("dispatch.sidebar.suggestionGrantKey"),
  ];
  const appContent = (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {notice}
      <WorkspaceAppLayoutNotice />
      <InvitationBanner />
      {isChatRoute && chatFirstMode && chatFirstNotice ? (
        <AppNotice onDismiss={() => setChatFirstNotice(null)}>
          {chatFirstNotice}
        </AppNotice>
      ) : null}
      <main
        className={cn(
          "min-h-0 flex-1",
          isChatRoute || isWorkspaceAppRoute
            ? "overflow-hidden"
            : "overflow-y-auto",
        )}
      >
        {showAgentControls ? (
          <>
            <div className="pointer-events-none sticky top-0 z-10 flex justify-end px-4 pt-2 lg:px-6">
              <Button
                variant="ghost"
                size="icon-sm"
                className="pointer-events-auto absolute start-4 top-2 lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <IconLayoutSidebar className="h-4 w-4" />
              </Button>
              <div className="pointer-events-auto flex items-center gap-1">
                <RunsTray limit={8} onOpenThread={openRunThread} />
                <AgentToggleButton className="h-8 w-8 rounded-md bg-background/80 hover:bg-accent" />
              </div>
            </div>
            <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6">
              {localPathname !== "/overview" && (pageTitle || headerActions) ? (
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">{pageTitle}</div>
                  {headerActions ? (
                    <div className="flex shrink-0 items-center gap-2">
                      {headerActions}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {children}
            </div>
          </>
        ) : (
          children
        )}
      </main>
    </div>
  );
  const workspaceAppChatRegistration = workspaceAppId
    ? chatFirstAppRegistrations.find(
        (app) => app.id.toLowerCase() === workspaceAppId.toLowerCase(),
      )
    : undefined;
  // Layout, not the app route component, is what renders the kept-alive pane,
  // so the deep path a URL carries has to be handed to it here or every app URL
  // opens the app's home.
  const workspaceAppDeepPath = workspaceAppRouteActive
    ? workspaceAppInitialPathFromPathname(
        localPathname,
        location.search,
        location.hash,
      )
    : undefined;
  const workspaceAppContent =
    workspaceAppRouteActive && workspaceAppId ? (
      workspaceAppChatRegistration ? (
        <WorkspaceAppChatRail
          appId={workspaceAppId}
          appName={workspaceAppChatRegistration.name ?? workspaceAppId}
          agentPageHref={agentPageHref}
          onFullscreenRequest={openAskAgentFullscreen}
          browserTabId={workspaceAppChildTab.browserTabId}
        >
          <WorkspaceAppKeepAlive
            activeAppId={workspaceAppId}
            claimBrowserTab
            onViewReaderChange={workspaceAppChildTab.onViewReaderChange}
            {...(workspaceAppDeepPath
              ? { initialPath: workspaceAppDeepPath }
              : {})}
          />
        </WorkspaceAppChatRail>
      ) : (
        <WorkspaceAppKeepAlive
          activeAppId={workspaceAppId}
          {...(workspaceAppDeepPath
            ? { initialPath: workspaceAppDeepPath }
            : {})}
        />
      )
    ) : (
      <WorkspaceAppKeepAlive
        activeAppId={workspaceAppRouteActive ? workspaceAppId : null}
      />
    );
  const content = isChatRoute ? (
    <div
      className={cn(
        "agent-layout-main-surface flex h-full min-w-0 flex-1 overflow-hidden",
        chatFirstMode && "dispatch-chat-first-surface",
      )}
    >
      {chatFirstAppTakesMain ? (
        <div
          className="flex min-w-0 flex-1 flex-col overflow-hidden"
          data-dispatch-chat-first-main-app
        >
          {chatFirstSurfaceContent}
        </div>
      ) : chatFirstMode ? (
        <ChatPaneAppContext.Provider value={chatPaneApp}>
          <div
            className="dispatch-chat-column dispatch-shell"
            data-pane-open={chatPaneShown || undefined}
            data-hidden={(chatPaneShown && chatColumnHidden) || undefined}
            style={
              {
                "--dispatch-chat-column-width": `${chatColumn.width}px`,
              } as CSSProperties
            }
          >
            <ChatHeader
              threadId={chatFirstHasActiveChat ? chatFirstSurfaceScope : null}
              paneOpen={chatPaneShown}
              paneApp={chatPaneApp}
              onCloseChat={() => setChatColumnHidden(true)}
              onNewChat={startChatInPlace}
              reopenApp={reopenAppId ? chatPaneAppFor(reopenAppId) : null}
              onReopenApp={(app) =>
                openChatFirstPane({ appId: app.id }, "side", false, true)
              }
              onOpenSidebar={() => setMobileOpen(true)}
            />
            {appContent}
          </div>
          {chatPaneShown ? (
            <>
              {chatColumnHidden ? null : (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={t("mvpHome.resizeChat")}
                  aria-valuenow={chatColumn.width}
                  tabIndex={0}
                  className="dispatch-pane-resize-handle"
                  onPointerDown={chatColumn.onPointerDown}
                  onKeyDown={chatColumn.onKeyDown}
                />
              )}
              <section
                className="dispatch-app-pane dispatch-shell"
                aria-label={chatPaneApp?.name ?? chatFirstCopy("sideSurfaces")}
                data-chat-first-surface-panel
              >
                {chatPaneApp ? (
                  <AppPaneHeader
                    app={chatPaneApp}
                    href={
                      chatPaneAppSummary
                        ? workspaceAppHref(chatPaneAppSummary)
                        : null
                    }
                    chatHidden={chatColumnHidden}
                    onOpenChat={() => setChatColumnHidden(false)}
                    onClose={closeChatPaneApp}
                  />
                ) : (
                  chatFirstSurfaceTabsBar
                )}
                {chatFirstSurfaceContent}
              </section>
            </>
          ) : null}
        </ChatPaneAppContext.Provider>
      ) : (
        appContent
      )}
    </div>
  ) : workspaceAppRouteActive ? null : isWorkspaceAppRoute ? (
    appContent
  ) : (
    <AgentSidebar
      position="right"
      defaultOpen={false}
      agentPageHref={agentPageHref}
      chatViewTransition
      storageKey="dispatch"
      openOnChatRunning={chatHomeHandoffActive}
      onFullscreenRequest={openAskAgentFullscreen}
      emptyStateText={t("dispatch.sidebar.emptyAgentText")}
      suggestions={sidebarSuggestions}
    >
      {appContent}
    </AgentSidebar>
  );

  return (
    <DispatchExtensionsContext.Provider value={extensions}>
      <DispatchWorkspaceAppLauncherContext.Provider value={chatHomeAppLauncher}>
        <HeaderActionsProvider>
          <div className="agent-layout-shell flex h-screen w-full overflow-hidden bg-background">
            {isRedesignedSettingsRoute ? null : (
              <aside
                data-collapsed={sidebarCollapsed ? "true" : "false"}
                className={cn(
                  "agent-layout-left-drawer hidden shrink-0 flex-col border-e !border-e-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out lg:flex",
                  sidebarCollapsed ? "w-14" : "w-[260px]",
                  chatFirstMode &&
                    "[--agent-layout-left-drawer-expanded-width:280px]",
                )}
              >
                <NavContent
                  extensions={extensions}
                  brandName={brandName}
                  brandIcon={brandIcon}
                  chatFirstMode={chatFirstMode}
                  chatFirstEmbedded={chatFirstEmbedded}
                  collapsed={sidebarCollapsed}
                  chatFirstAppLayout={chatFirstAppLayout}
                  onChatFirstTogglePinned={toggleChatFirstAppPinned}
                  chatFirstApps={chatFirstAppItems}
                  chatFirstAppsStatus={chatFirstWorkspaceAppsStatus}
                  chatFirstAppsError={
                    chatFirstAppsError ? chatFirstCopy("appsLoadError") : null
                  }
                  chatFirstActiveAppId={chatFirstActiveAppId}
                  onChatFirstNewChat={() => {
                    closeChatFirstSessionWatch();
                    chatFirstSurfaceTabsStore.closeAll();
                    setChatFirstSurfacePanelOpen(false);
                  }}
                  onChatFirstAppOpen={(app) => {
                    if (isDispatchWorkspaceAppId(app.id)) return;
                    openChatFirstApp(app);
                  }}
                  onChatFirstAppsRetry={() => {
                    void chatFirstAppsQuery.refetch();
                    void chatFirstConnectedAppsQuery.refetch();
                  }}
                  collapsible
                  onCollapsedChange={setSidebarCollapsed}
                />
              </aside>
            )}

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetContent
                side="left"
                className={cn(
                  "bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden",
                  chatFirstMode ? "w-full sm:max-w-none" : "w-72",
                )}
              >
                <SheetTitle className="sr-only">
                  {t("dispatch.nav.navigation")}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {t("dispatch.nav.navigationDescription")}
                </SheetDescription>
                <div className="flex h-full w-full flex-col">
                  <NavContent
                    extensions={extensions}
                    brandName={brandName}
                    brandIcon={brandIcon}
                    chatFirstMode={chatFirstMode}
                    chatFirstEmbedded={chatFirstEmbedded}
                    collapsed={false}
                    chatFirstAppLayout={chatFirstAppLayout}
                    onChatFirstTogglePinned={toggleChatFirstAppPinned}
                    chatFirstApps={chatFirstAppItems}
                    chatFirstAppsStatus={chatFirstWorkspaceAppsStatus}
                    chatFirstAppsError={
                      chatFirstAppsError ? chatFirstCopy("appsLoadError") : null
                    }
                    chatFirstActiveAppId={chatFirstActiveAppId}
                    onChatFirstNewChat={() => {
                      closeChatFirstSessionWatch();
                      chatFirstSurfaceTabsStore.closeAll();
                      setChatFirstSurfacePanelOpen(false);
                    }}
                    onChatFirstAppOpen={openChatFirstApp}
                    onChatFirstAppsRetry={() => {
                      void chatFirstAppsQuery.refetch();
                      void chatFirstConnectedAppsQuery.refetch();
                    }}
                    onNavigate={() => setMobileOpen(false)}
                    onClose={() => setMobileOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>

            <div className="relative min-w-0 flex-1 overflow-hidden">
              {content}
              {workspaceAppContent}
            </div>
          </div>
        </HeaderActionsProvider>
      </DispatchWorkspaceAppLauncherContext.Provider>
    </DispatchExtensionsContext.Provider>
  );
}
