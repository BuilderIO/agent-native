import {
  insertAgentComposerReference,
  markAgentChatHomeHandoff,
  readChatFirstMode,
  requestAgentTaskOpen,
} from "@agent-native/core/client/agent-chat";
import { appBasePath, appPath } from "@agent-native/core/client/api-path";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  AgentChatHome,
  type AgentChatHomeProps,
} from "@agent-native/toolkit/app/chat/AgentChatHome";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { ActionQueryError } from "../../components/action-query-error";
import { useDispatchAppMentionProps } from "../../components/app-mentions";
import { ChatActionSuggestions } from "../../components/chat-action-suggestions";
import { DispatchChatHomeApps } from "../../components/chat-home-apps";
import { useDispatchExtensions } from "../../components/layout/Layout";
import { AppEmptyState } from "../../components/shell/app-empty-state";
import { useChatPaneApp } from "../../components/shell/chat-pane-context";
import { Skeleton } from "../../components/ui/skeleton";
import { submitOverviewPrompt } from "../../lib/overview-chat";

interface WorkspaceAgentResource {
  id: string;
  name: string;
  description: string | null;
  path: string;
  content: string;
  scope: "all" | "selected";
  updatedAt: number;
}

function chatThreadPath(threadId: string | null, agentPath?: string): string {
  const path = threadId ? `/chat/${encodeURIComponent(threadId)}` : "/chat";
  return agentPath ? `${path}?agent=${encodeURIComponent(agentPath)}` : path;
}

function stripBasePath(pathname: string): string {
  const basePath = appBasePath();
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

function isChatPath(pathname: string): boolean {
  return pathname === "/chat" || pathname.startsWith("/chat/");
}

function threadIdFromPath(pathname: string): string | null {
  const match = stripBasePath(pathname).match(/^\/chat\/([^/]+)/);
  if (!match) return null;
  try {
    const value = decodeURIComponent(match[1]).trim();
    return value || null;
  } catch {
    return null;
  }
}

function dispatchNavTarget(path: string): string {
  if (typeof window === "undefined") return path;
  const basePath = appBasePath();
  if (!basePath) return path;
  const pathname = window.location.pathname;
  const routerHasBasename =
    pathname === basePath || pathname.startsWith(`${basePath}/`);
  return routerHasBasename ? path : appPath(path);
}

interface DispatchThreadUrlSync {
  routeThreadId: string | null;
  getPath: (threadId: string | null) => string;
  navigate: (path: string, options?: { replace?: boolean }) => void;
}

interface DispatchChatLocationState {
  dispatchPrompt?: {
    id?: string | number;
    message?: string;
    selectedModel?: string | null;
    selectedEngine?: string | null;
    selectedEffort?: AgentChatHomeProps["selectedEffort"];
  };
  dispatchThread?: {
    id?: string | number;
    threadId?: string;
    parentThreadId?: string;
    description?: string;
    name?: string;
  };
}

export function meta() {
  return [{ title: "Chat — Dispatch" }];
}

export default function ChatRoute() {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const routeThreadId = threadIdFromPath(location.pathname);
  const agentPath = new URLSearchParams(location.search).get("agent");
  const agentsQuery = useActionQuery<WorkspaceAgentResource[]>(
    "list-workspace-resources",
    { kind: "agent" },
    { enabled: Boolean(agentPath), staleTime: 30_000 },
  );
  const agent = useMemo(
    () =>
      agentPath
        ? (agentsQuery.data ?? []).find((resource) => {
            const profileId = resource.path
              .replace(/^agents\//, "")
              .replace(/\.md$/, "");
            return (
              resource.path === agentPath ||
              resource.id === agentPath ||
              profileId === agentPath
            );
          })
        : undefined,
    [agentPath, agentsQuery.data],
  );
  const agentScope = useMemo(
    () =>
      agent
        ? {
            type: "agent",
            id: agent.id,
            label: agent.name,
            contextKey: `dispatch-agent:${agent.id}`,
          }
        : null,
    [agent],
  );
  const handledStateIds = useRef(new Set<string>());
  const extensions = useDispatchExtensions();
  const appMentionProps = useDispatchAppMentionProps();
  const paneApp = useChatPaneApp();
  const chatFirstMode =
    extensions?.chatFirst === true ||
    readChatFirstMode() ||
    new URLSearchParams(location.search).get("chatFirst") === "1";

  const isMountedRef = useRef(true);
  const locationPathnameRef = useRef(location.pathname);
  const tracksWindowChatPathRef = useRef(false);
  useEffect(() => {
    locationPathnameRef.current = location.pathname;
    if (
      typeof window !== "undefined" &&
      isChatPath(stripBasePath(window.location.pathname))
    ) {
      tracksWindowChatPathRef.current = true;
    }
  }, [location.pathname]);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const navigateThreadUrl = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      if (!isMountedRef.current) return;
      if (!isChatPath(stripBasePath(locationPathnameRef.current))) return;
      if (
        tracksWindowChatPathRef.current &&
        typeof window !== "undefined" &&
        !isChatPath(stripBasePath(window.location.pathname))
      ) {
        return;
      }
      void navigate(dispatchNavTarget(path), options);
    },
    [navigate],
  );
  const threadUrlSync = useMemo<DispatchThreadUrlSync>(
    () => ({
      routeThreadId: routeThreadId ?? null,
      getPath: (threadId) => chatThreadPath(threadId, agentPath ?? undefined),
      navigate: navigateThreadUrl,
    }),
    [agentPath, routeThreadId, navigateThreadUrl],
  );
  const state = location.state as DispatchChatLocationState | null;
  const prompt = state?.dispatchPrompt;
  const thread = state?.dispatchThread;
  const [pendingOverviewPrompt, setPendingOverviewPrompt] = useState<
    DispatchChatLocationState["dispatchPrompt"] | null
  >(null);
  const activePrompt = prompt?.message ? prompt : pendingOverviewPrompt;

  useEffect(() => {
    if (routeThreadId) setPendingOverviewPrompt(null);
  }, [routeThreadId]);

  useEffect(() => {
    const message = prompt?.message?.trim();
    const threadId = thread?.threadId?.trim();
    if (!message && !threadId) return;

    const stateId = String(
      prompt?.id ?? thread?.id ?? `${message ?? ""}:${threadId ?? ""}`,
    );
    if (handledStateIds.current.has(stateId)) return;
    handledStateIds.current.add(stateId);

    const timer = window.setTimeout(() => {
      if (threadId) {
        const parentThreadId = thread?.parentThreadId?.trim();
        if (parentThreadId && parentThreadId !== threadId) {
          requestAgentTaskOpen({
            threadId,
            parentThreadId,
            description: thread?.description,
            name: thread?.name,
          });
        } else {
          window.dispatchEvent(
            new CustomEvent("agent-chat:open-thread", {
              detail: { threadId },
            }),
          );
        }
      }
      if (message) {
        setPendingOverviewPrompt(prompt ?? null);
        submitOverviewPrompt(message, prompt?.selectedModel, {
          openSidebar: false,
          reuseEmptyTab: true,
          selectedEngine: prompt?.selectedEngine,
          selectedEffort: prompt?.selectedEffort,
        });
      }
      void navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: null,
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    location.hash,
    location.pathname,
    location.search,
    navigate,
    prompt?.id,
    prompt?.message,
    prompt?.selectedModel,
    prompt?.selectedEngine,
    prompt?.selectedEffort,
    thread?.id,
    thread?.threadId,
    thread?.parentThreadId,
    thread?.description,
    thread?.name,
  ]);

  useEffect(() => {
    function handleChatRunning(event: Event) {
      const detail = (event as CustomEvent).detail;
      if (detail?.isRunning === true) markAgentChatHomeHandoff("dispatch");
    }

    window.addEventListener("agentNative.chatRunning", handleChatRunning);
    return () =>
      window.removeEventListener("agentNative.chatRunning", handleChatRunning);
  }, []);

  useEffect(() => {
    if (!agent) return;
    const timer = window.setTimeout(() => {
      insertAgentComposerReference(
        {
          label: agent.name,
          icon: "agent",
          source: "agent:custom",
          refType: "custom-agent",
          refId: agent.id,
          refPath: agent.path,
          slotKey: "dispatch-agent",
          slotLabel: "Agent",
        },
        { openSidebar: false },
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [agent?.id, agent?.name, agent?.path]);

  if (agentPath && agentsQuery.isLoading) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-4 bg-background px-4 py-6 sm:px-6">
        <Skeleton className="mx-auto h-6 w-48" />
        <Skeleton className="mx-auto h-12 w-full max-w-2xl" />
      </div>
    );
  }

  if (agentPath && agentsQuery.isError) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-background px-4">
        <ActionQueryError
          error={agentsQuery.error}
          onRetry={() => void agentsQuery.refetch()}
        />
      </div>
    );
  }

  if (agentPath && !agent) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        This agent is no longer available.
      </div>
    );
  }

  return (
    <div className="dispatch-chat-panel flex h-full min-h-0 flex-col bg-background">
      <AgentChatHome
        key={agent ? `agent-${agent.id}` : "dispatch"}
        {...appMentionProps}
        className="flex-1 min-h-0"
        contentClassName="max-w-none"
        surfaceClassName="dispatch-chat-panel"
        chatViewTransition
        defaultMode="chat"
        storageKey={agent ? `dispatch-agent-${agent.id}` : "dispatch"}
        scope={agentScope}
        threadUrlSync={threadUrlSync}
        showHeader={false}
        showPageHeader={!chatFirstMode}
        showTabBar={false}
        dynamicSuggestions={false}
        suppressInlineOpenApp={chatFirstMode}
        suggestions={
          agent || routeThreadId || activePrompt?.message
            ? []
            : [
                t("dispatch.pages.suggestionWorkspaceHealth"),
                t("dispatch.pages.suggestionOnboardingApp"),
                t("dispatch.pages.suggestionAnalyticsAgents"),
              ]
        }
        emptyStateText={t("dispatch.pages.chatAcrossAppsDescription", {
          defaultValue:
            "Route work, inspect status, or create something new from one place.",
        })}
        centerComposerWhenEmpty={
          !activePrompt?.message && !routeThreadId && !paneApp
        }
        composerLayoutVariant={
          activePrompt?.message || routeThreadId || paneApp ? "default" : "hero"
        }
        composerPlaceholder={
          agent
            ? `Ask ${agent.name}...`
            : paneApp && !routeThreadId
              ? t("mvpHome.placeholderApp", { name: paneApp.name })
              : routeThreadId || activePrompt?.message
                ? t("mvpHome.placeholderReply")
                : t("mvpHome.placeholderNewChat")
        }
        homeIntroSlot={
          agent ? (
            <div className="dispatch-chat-intro">
              <h1>{agent.name}</h1>
              {agent.description ? <p>{agent.description}</p> : null}
            </div>
          ) : !activePrompt?.message && !routeThreadId ? (
            paneApp ? (
              <AppEmptyState app={paneApp} />
            ) : (
              <div className="dispatch-chat-intro">
                <h1>{t("mvpHome.homeTitle")}</h1>
              </div>
            )
          ) : null
        }
        threadFooterSlot={({ threadId }) =>
          threadId ? (
            <ChatActionSuggestions key={threadId} threadId={threadId} />
          ) : null
        }
        afterComposerSlot={
          !agent &&
          !paneApp &&
          !prompt?.message &&
          !threadUrlSync.routeThreadId ? (
            <DispatchChatHomeApps />
          ) : null
        }
      />
    </div>
  );
}
