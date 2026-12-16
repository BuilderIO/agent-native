import { customViewIdSchema } from "@agent-native/toolkit/app/house/custom-views";
import { appBasePath, appPath } from "@agent-native/core/client/api-path";
import {
  readClientAppState,
  setClientAppState,
} from "@agent-native/core/client/application-state";
import {
  useAgentRouteState,
  type AgentRouteLocation,
} from "@agent-native/core/client/navigation";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  UNSAFE_DataRouterContext,
  useLocation,
  useNavigate,
} from "react-router";

import {
  AGENT_DRAFT_SIGNAL_KEY,
  readAgentDraftSignalEntry,
  shouldApplyAgentDraftDiscardSignal,
  shouldShowAgentDraftSignal,
} from "../../shared/agent-draft-signal";
import { isInboxSplitId, type InboxSplitId } from "../../shared/inbox-threads";
import { useMailExperience } from "../components/experience/MailExperienceProvider";
import {
  ASK_AI_THREAD_PARAM,
  canOpenMailCalendar,
  normalizeMailListFilterName,
  parseWorkspaceRoute,
  readMailSearchPath,
} from "../components/mail/mail-workspace-route";
import { resolvePanel } from "../components/mail/mail-workspace-utils";
import type { MailPanel } from "../components/mail/types";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../components/settings/mail-settings-store";
import {
  AGENT_DRAFT_DISCARD,
  AGENT_DRAFT_NAVIGATION,
  AGENT_COMPOSE_MATCH,
  AGENT_DRAFT_MATCH,
  FLUSH_COMPOSE_INPUT,
  type AgentComposeTarget,
  agentDraftDiscard,
  agentDraftNavigation,
} from "../lib/agent-draft-navigation";
import {
  isMailComposeRequestKind,
  requestMailCompose,
  type MailComposeRequestKind,
} from "../lib/mail-compose-request";
import { waitForMailNavigationReads } from "../lib/mail-navigation-pause";
import { stripMailSearchQueryFromPath } from "../lib/mail-search-query";
import { TAB_ID } from "../lib/tab-id";
import { useMailLab } from "./use-mail-lab";

export interface NavigationState {
  view: string;
  path: string;
  destination?: "mail" | "calendar" | "settings";
  sample?: boolean;
  splitId?: InboxSplitId;
  folder?: string | undefined;
  filters?: string | undefined;
  draftId?: string | undefined;
  accountEmail?: string | undefined;
  customViewId?: string;
  threadId?: string | undefined;
  selectedThreadId?: string | undefined;
  panel?: MailPanel;
  askAi?: boolean;
  searchOpen?: boolean;
  priority?: boolean;
  calendarView?: "day" | "week";
  date?: string;
  experienceProfile?: "reference" | "agent-native";
  _writeId?: string;
}

function getMailNavigationState(
  {
    pathname,
    searchParams,
  }: Pick<AgentRouteLocation, "pathname" | "searchParams">,
  profile: NavigationState["experienceProfile"],
  calendarLab: boolean,
  primaryTimeZone: string | undefined,
): NavigationState {
  const inboundThreadId = threadIdFromPath(pathname);
  const isCommittedSearch = readMailSearchPath(pathname).kind === "search";
  const isSettings =
    pathname === "/settings" || pathname.startsWith("/settings/");
  const isHome =
    pathname === "/" ||
    pathname === "/home" ||
    isCommittedSearch ||
    inboundThreadId !== undefined;
  const destination = isSettings
    ? "settings"
    : isHome &&
        searchParams.get("destination") === "calendar" &&
        canOpenMailCalendar(searchParams, calendarLab)
      ? "calendar"
      : isHome
        ? "mail"
        : undefined;
  const state: NavigationState = {
    view: destination ?? viewFromPath(pathname),
    ...(profile ? { experienceProfile: profile } : {}),
    path: appPath(isCommittedSearch ? "/home" : pathname),
    ...(destination ? { destination } : {}),
  };

  if (destination === "mail") {
    const customViewId = customViewIdSchema.safeParse(searchParams.get("cv"));
    if (customViewId.success) state.customViewId = customViewId.data;
    state.sample = searchParams.get("sample") === "1";
    const splitId = searchParams.get("split");
    state.splitId = isInboxSplitId(splitId) ? splitId : "important";
    state.folder = searchParams.get("folder") || undefined;
    state.filters =
      normalizeMailListFilterName(searchParams.get("filters")) ?? undefined;
    state.accountEmail = searchParams.get("account")?.trim() || undefined;
    state.draftId =
      searchParams.get("draftId") ||
      searchParams.get("selectedDraft") ||
      undefined;
    state.threadId =
      inboundThreadId ??
      (searchParams.get("thread") || searchParams.get("threadId") || undefined);
    state.selectedThreadId =
      state.threadId ?? (searchParams.get("selected") || undefined);
    const panelParam = searchParams.get("panel");
    if (panelParam) state.panel = resolvePanel(panelParam);
    state.askAi = searchParams.get("askAi") === "1";
    state.searchOpen = isCommittedSearch || searchParams.get("search") === "1";
    state.priority = searchParams.get("priority") === "1";
  }

  if (destination === "calendar") {
    state.calendarView = searchParams.get("view") === "week" ? "week" : "day";
    state.date = calendarDate(searchParams.get("date"), primaryTimeZone);
  }

  return state;
}

/** A navigate command may also ask for a composer on the thread it opens. */
export interface NavigateCommand extends NavigationState {
  compose?: MailComposeRequestKind;
  body?: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  from?: string;
  subject?: string;
  accountEmail?: string;
  discardDraftId?: string;
  pointViewId?: string;
}

export const MAIL_NAVIGATION_WRITE_DEBOUNCE_MS = 150;

export function useNavigationState() {
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const profile = useMailExperience()?.data?.profile;
  const calendarLab = useMailLab("calendar");
  const primaryTimeZone = primaryMailTimeZone(useMailSettings());
  const getNavigationState = useCallback(
    (location: Pick<AgentRouteLocation, "pathname" | "searchParams">) => {
      const committed = router?.state.location;
      const committedParams =
        committed && new URLSearchParams(committed.search);
      const current =
        committed &&
        committedParams &&
        committedParams.get("split") !== location.searchParams.get("split")
          ? {
              pathname: routerPath(committed.pathname),
              searchParams: committedParams,
            }
          : location;
      return getMailNavigationState(
        current,
        profile,
        calendarLab,
        primaryTimeZone,
      );
    },
    [calendarLab, primaryTimeZone, profile, router],
  );
  const routeState = useAgentRouteState<NavigationState, NavigateCommand>({
    browserTabId: TAB_ID,
    requestSource: TAB_ID,
    beforeCommandRead: waitForMailNavigationReads,
    writeDebounceMs: MAIL_NAVIGATION_WRITE_DEBOUNCE_MS,
    getNavigationState,
    onNavigate: runMailNavigateCommand,
    getCommandPath: mailCommandPath,
  });

  const navigationState = routeState?.navigationState ?? null;
  const pendingStateRef = useRef<NavigationState | null>(null);
  const lastSerializedRef = useRef<string | null>(null);

  useEffect(() => {
    const publishNavigation = (
      location: Pick<Location, "pathname" | "search">,
    ) => {
      const navigationState = getMailNavigationState(
        {
          pathname: routerPath(location.pathname),
          searchParams: new URLSearchParams(location.search),
        },
        profile,
        calendarLab,
        primaryTimeZone,
      );
      pendingStateRef.current = null;
      lastSerializedRef.current = JSON.stringify(navigationState);
      void setClientAppState(`navigation:${TAB_ID}`, navigationState, {
        keepalive: true,
        requestSource: TAB_ID,
      }).catch((error) =>
        console.error("Failed to sync Mail navigation.", error),
      );
    };
    const onPopState = () => publishNavigation(window.location);
    const splitFor = (search: string) =>
      new URLSearchParams(search).get("split");
    let split = router ? splitFor(router.state.location.search) : null;
    const unsubscribe = router?.subscribe(({ location }) => {
      const nextSplit = splitFor(location.search);
      if (nextSplit === split) return;
      split = nextSplit;
      publishNavigation(location);
    });
    window.addEventListener("popstate", onPopState);
    return () => {
      unsubscribe?.();
      window.removeEventListener("popstate", onPopState);
    };
  }, [calendarLab, primaryTimeZone, profile, router]);

  useEffect(() => {
    if (!navigationState) {
      pendingStateRef.current = null;
      return;
    }
    let serialized: string;
    try {
      serialized = JSON.stringify(navigationState);
    } catch {
      return;
    }
    if (serialized === lastSerializedRef.current) return;
    lastSerializedRef.current = serialized;
    pendingStateRef.current = navigationState;
    const timer = window.setTimeout(() => {
      if (pendingStateRef.current === navigationState) {
        pendingStateRef.current = null;
      }
    }, MAIL_NAVIGATION_WRITE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [navigationState]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const flushPendingNavigationState = () => {
      const pending = pendingStateRef.current;
      if (!pending) return;
      pendingStateRef.current = null;
      void setClientAppState(`navigation:${TAB_ID}`, pending, {
        keepalive: true,
        requestSource: TAB_ID,
      }).catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingNavigationState();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushPendingNavigationState();
    };
  }, []);
}

const HANDLED_AGENT_COMMAND_IDS = new Set<string>();
const MAX_HANDLED_AGENT_COMMAND_IDS = 64;
const HANDLED_AGENT_COMMANDS_STORAGE_KEY = "mail-2:handled-agent-commands:v1";

function readPersistedHandledAgentCommands(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(
      HANDLED_AGENT_COMMANDS_STORAGE_KEY,
    );
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item !== "")
      .slice(-MAX_HANDLED_AGENT_COMMAND_IDS);
  } catch {
    // In-memory deduplication still covers the active document when sessionStorage is unavailable.
    return [];
  }
}

function persistHandledAgentCommand(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readPersistedHandledAgentCommands().filter(
      (item) => item !== id,
    );
    existing.push(id);
    window.sessionStorage.setItem(
      HANDLED_AGENT_COMMANDS_STORAGE_KEY,
      JSON.stringify(existing.slice(-MAX_HANDLED_AGENT_COMMAND_IDS)),
    );
  } catch {
    // In-memory deduplication still covers the active document when sessionStorage is unavailable.
  }
}

export function hasHandledAgentCommand(id: string | undefined): boolean {
  if (typeof id !== "string" || id.length === 0) return false;
  if (HANDLED_AGENT_COMMAND_IDS.has(id)) return true;
  const persisted = readPersistedHandledAgentCommands();
  if (!persisted.includes(id)) return false;
  HANDLED_AGENT_COMMAND_IDS.add(id);
  return true;
}

export function markAgentCommandHandled(id: string | undefined): void {
  if (typeof id !== "string" || !id) return;
  HANDLED_AGENT_COMMAND_IDS.add(id);
  if (HANDLED_AGENT_COMMAND_IDS.size > MAX_HANDLED_AGENT_COMMAND_IDS) {
    const oldest = HANDLED_AGENT_COMMAND_IDS.values().next().value;
    if (oldest !== undefined) HANDLED_AGENT_COMMAND_IDS.delete(oldest);
  }
  persistHandledAgentCommand(id);
}

export function runMailNavigateCommand(command: NavigateCommand): void {
  if (hasHandledAgentCommand(command._writeId)) return;
  markAgentCommandHandled(command._writeId);
  const discarded = agentDraftDiscard(command);
  if (discarded && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(AGENT_DRAFT_DISCARD, { detail: discarded }),
    );
    return;
  }
  const target = commandPath(command);
  const draft = target && agentDraftNavigation(target);
  if (draft && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(AGENT_DRAFT_NAVIGATION, {
        detail: { ...draft, intercepted: interceptDraftNavigation(target) },
      }),
    );
  }
  const targetUrl = new URL(target, "http://mail.local");
  const hasDraftId = targetUrl.searchParams.has("draftId");
  const targetThreadId =
    targetUrl.searchParams.get("thread") ||
    targetUrl.searchParams.get("threadId");
  if (hasDraftId && !targetThreadId) return;
  if (!isMailComposeRequestKind(command.compose)) return;
  window.dispatchEvent(new Event(FLUSH_COMPOSE_INPUT));
  const body = typeof command.body === "string" ? command.body : undefined;
  if (command.compose === "new") {
    requestMailCompose({
      kind: "new",
      to: stringList(command.to),
      cc: stringList(command.cc),
      bcc: stringList(command.bcc),
      ...(typeof command.from === "string" && command.from
        ? { from: command.from }
        : {}),
      subject: typeof command.subject === "string" ? command.subject : "",
      body,
    });
    return;
  }
  if (!targetThreadId) return;
  const cc = stringList(command.cc);
  const bcc = stringList(command.bcc);
  requestMailCompose({
    threadId: targetThreadId,
    kind: command.compose,
    ...(cc.length ? { cc } : {}),
    ...(bcc.length ? { bcc } : {}),
    body,
  });
}

export function mailCommandPath(command: NavigateCommand): string {
  if (hasHandledAgentCommand(command._writeId)) return "";
  if (agentDraftDiscard(command)) {
    return `${routerPath(window.location.pathname)}${window.location.search}${window.location.hash}`;
  }
  if (composerStaysOpen(command))
    return `${routerPath(window.location.pathname)}${window.location.search}${window.location.hash}`;
  if (command.compose === "new") {
    const docked = dockNewComposeNavigation();
    if (docked) return docked;
  }
  const path = commandPath(command);
  if (interceptDraftNavigation(path)) {
    return `${routerPath(window.location.pathname)}${window.location.search}${window.location.hash}`;
  }
  return keepAskAiOpen(
    dockNewDraftNavigation(path),
    typeof window === "undefined" ? "" : window.location.search,
    typeof window === "undefined" ? false : askAiOpenOnCurrentRoute(),
  );
}

export function useAgentDraftSignal() {
  const navigate = useNavigate();
  const location = useLocation();
  const listeningSinceRef = useRef(Date.now());
  const handledRef = useRef<string | null>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof document === "undefined" || document.visibilityState === "visible",
  );
  const { data, refetch } = useQuery({
    queryKey: ["app-state", AGENT_DRAFT_SIGNAL_KEY],
    queryFn: async () =>
      readAgentDraftSignalEntry(
        await readClientAppState(AGENT_DRAFT_SIGNAL_KEY),
      ),
    retry: false,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibilityChange = () => {
      const nowVisible = document.visibilityState === "visible";
      setVisible(nowVisible);
      if (nowVisible) void refetch();
    };
    const onVisibleRefresh = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibleRefresh);
    window.addEventListener("agentNative:refresh-data", onVisibleRefresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibleRefresh);
      window.removeEventListener("agentNative:refresh-data", onVisibleRefresh);
    };
  }, [refetch]);
  useEffect(() => {
    if (!data || typeof window === "undefined") return;
    const signalId = data.signal.id;
    if (handledRef.current === signalId) return;
    if (hasHandledAgentCommand(signalId)) {
      handledRef.current = signalId;
      return;
    }
    const pathname = routerPath(location.pathname);
    const search = location.search;
    const hash = location.hash;
    const isVisible = visible && document.visibilityState === "visible";
    if (data.kind === "discard") {
      const apply = shouldApplyAgentDraftDiscardSignal(data.signal, {
        visible: isVisible,
        pathname,
        search,
        listeningSince: listeningSinceRef.current,
        now: Date.now(),
        tabId: TAB_ID,
      });
      if (!apply) return;
      handledRef.current = signalId;
      runMailNavigateCommand({
        view: "mail",
        path: "/home",
        accountEmail: data.signal.accountEmail,
        discardDraftId: data.signal.discardedDraftId,
        _writeId: signalId,
      });
      return;
    }
    const params = new URLSearchParams(search);
    const show = shouldShowAgentDraftSignal(data.signal, {
      visible: isVisible,
      pathname,
      search,
      openThreadId:
        threadIdFromPath(pathname) ??
        (params.get("thread") || params.get("threadId") || undefined),
      listeningSince: listeningSinceRef.current,
      now: Date.now(),
      tabId: TAB_ID,
    });
    if (!show) return;
    handledRef.current = signalId;
    const command: NavigateCommand = {
      view: "mail",
      path: data.signal.path,
      _writeId: signalId,
      ...(data.signal.compose ? { compose: data.signal.compose } : {}),
      ...(data.signal.body !== undefined ? { body: data.signal.body } : {}),
      ...(data.signal.to ? { to: data.signal.to } : {}),
      ...(data.signal.cc ? { cc: data.signal.cc } : {}),
      ...(data.signal.bcc ? { bcc: data.signal.bcc } : {}),
      ...(data.signal.from ? { from: data.signal.from } : {}),
      ...(data.signal.subject !== undefined
        ? { subject: data.signal.subject }
        : {}),
    };
    const path = mailCommandPath(command);
    runMailNavigateCommand(command);
    if (path && path !== `${pathname}${search}${hash}`) void navigate(path);
  }, [
    data,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    visible,
  ]);
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

const ASK_AI_DEFAULT_OPEN_VIEWPORT = "(min-width: 1200px)";

function askAiOpenOnCurrentRoute(): boolean {
  if (typeof window === "undefined") return false;
  return parseWorkspaceRoute(
    new URLSearchParams(window.location.search),
    "",
    readMailSearchPath(routerPath(window.location.pathname)),
    !window.matchMedia(ASK_AI_DEFAULT_OPEN_VIEWPORT).matches,
    document.documentElement.dataset.mailNative === "true" &&
      !document.querySelector('[data-an-house-app="mail-2"]'),
  ).askAiOpen;
}

function commandPath(command: NavigateCommand): string {
  const path = routerPath(
    stripMailSearchQueryFromPath(command.path || pathFromView(command.view)),
  );
  const url = new URL(path, "http://mail.local");
  if (command.pointViewId && typeof window !== "undefined") {
    const current = new URL(window.location.href);
    if (
      routerPath(current.pathname) === "/home" &&
      current.searchParams.get("destination") !== "calendar" &&
      (current.searchParams.get("account") ?? command.accountEmail) ===
        command.accountEmail
    ) {
      current.searchParams.set("cv", command.pointViewId);
      return `/home${current.search}${current.hash}`;
    }
  }
  if (
    command.splitId &&
    isInboxSplitId(command.splitId) &&
    url.pathname === "/home"
  )
    url.searchParams.set("split", command.splitId);
  if (command.threadId && !url.searchParams.has("thread"))
    url.searchParams.set("thread", command.threadId);
  if (command.draftId && !url.searchParams.has("draftId"))
    url.searchParams.set("draftId", command.draftId);
  if (
    command.draftId &&
    !url.searchParams.has("thread") &&
    !url.searchParams.has("threadId")
  )
    url.searchParams.set("folder", "drafts");
  if (command.accountEmail && !url.searchParams.has("account"))
    url.searchParams.set("account", command.accountEmail);
  const currentSearch =
    typeof window === "undefined" ? "" : window.location.search;
  return keepSampleMode(
    keepAskAiOpen(
      `${url.pathname}${url.search}${url.hash}`,
      currentSearch,
      typeof window === "undefined" ? false : askAiOpenOnCurrentRoute(),
    ),
  );
}

function interceptDraftNavigation(path: string): boolean {
  if (typeof window === "undefined") return false;
  const target = agentDraftNavigation(path);
  if (!target) return false;
  const current = new URL(window.location.href);
  if (
    routerPath(current.pathname) !== "/home" &&
    routerPath(current.pathname) !== "/" &&
    readMailSearchPath(routerPath(current.pathname)).kind !== "search"
  )
    return false;
  const currentAccount = current.searchParams.get("account");
  if (
    current.searchParams.get("compose") === "1" &&
    current.searchParams.get("draftId") === target.draftId &&
    currentAccount?.toLowerCase() === target.accountEmail.toLowerCase()
  )
    return true;
  return !window.dispatchEvent(
    new CustomEvent(AGENT_DRAFT_MATCH, { detail: target, cancelable: true }),
  );
}

function composerStaysOpen(command: NavigateCommand): boolean {
  if (typeof window === "undefined" || !command.compose) return false;
  const target = new URL(commandPath(command), "http://mail.local");
  if (target.searchParams.has("draftId")) return false;
  const account = new URLSearchParams(window.location.search).get("account");
  const wanted =
    command.accountEmail ?? target.searchParams.get("account") ?? account;
  if (account && wanted?.toLowerCase() !== account.toLowerCase()) return false;
  const detail: AgentComposeTarget = {
    kind: command.compose,
    threadId:
      command.compose === "new"
        ? null
        : (target.searchParams.get("thread") ??
          target.searchParams.get("threadId")),
    to: command.to ?? [],
    cc: command.cc ?? [],
  };
  return !window.dispatchEvent(
    new CustomEvent(AGENT_COMPOSE_MATCH, { detail, cancelable: true }),
  );
}

function dockNewComposeNavigation(): string | null {
  if (typeof window === "undefined") return null;
  const current = new URL(window.location.href);
  if (
    current.searchParams.get("destination") === "calendar" &&
    canOpenMailCalendar(current.searchParams)
  )
    return null;
  const pathname = routerPath(current.pathname);
  if (
    pathname !== "/" &&
    pathname !== "/home" &&
    readMailSearchPath(pathname).kind !== "search"
  )
    return null;
  for (const key of [
    "thread",
    "threadId",
    "selected",
    "selectedDraft",
    "draftId",
    "draftMessageId",
    "compose",
  ])
    current.searchParams.delete(key);
  return `${pathname}${current.search}${current.hash}`;
}

function dockNewDraftNavigation(path: string): string {
  if (typeof window === "undefined") return path;
  const target = new URL(path, "http://mail.local");
  const draft = agentDraftNavigation(path);
  if (
    !draft ||
    target.searchParams.has("thread") ||
    target.searchParams.has("threadId")
  )
    return path;
  const current = new URL(window.location.href);
  if (
    current.searchParams.get("destination") === "calendar" &&
    canOpenMailCalendar(current.searchParams)
  )
    return path;
  const pathname = routerPath(current.pathname);
  if (
    pathname !== "/" &&
    pathname !== "/home" &&
    readMailSearchPath(pathname).kind !== "search"
  )
    return path;
  for (const key of [
    "thread",
    "threadId",
    "selected",
    "selectedDraft",
    "draftMessageId",
  ])
    current.searchParams.delete(key);
  current.searchParams.set("account", draft.accountEmail);
  current.searchParams.set("draftId", draft.draftId);
  current.searchParams.set("compose", "1");
  if (draft.messageId)
    current.searchParams.set("draftMessageId", draft.messageId);
  return `${pathname}${current.search}${current.hash}`;
}

/**
 * The agent runs inside the Ask AI dock; a navigation it issues (opening a
 * draft or a thread) must not close the dock and hide its own answer. A
 * command that names askAi itself still wins.
 */
export function keepAskAiOpen(
  path: string,
  currentSearch: string,
  askAiOpen = new URLSearchParams(currentSearch).get("askAi") === "1",
): string {
  if (!askAiOpen) return path;
  const url = new URL(path, "http://mail.local");
  if (
    url.pathname !== "/home" &&
    url.pathname !== "/" &&
    readMailSearchPath(url.pathname).kind !== "search"
  )
    return path;
  if (url.searchParams.get("askAi") === "0") return path;
  if (url.searchParams.get("destination") === "calendar") return path;
  url.searchParams.set("askAi", "1");
  const chatThreadId = new URLSearchParams(currentSearch).get(
    ASK_AI_THREAD_PARAM,
  );
  if (chatThreadId && !url.searchParams.has(ASK_AI_THREAD_PARAM))
    url.searchParams.set(ASK_AI_THREAD_PARAM, chatThreadId);
  return `${url.pathname}${url.search}${url.hash}`;
}

function keepSampleMode(path: string): string {
  if (typeof window === "undefined") return path;
  if (new URLSearchParams(window.location.search).get("sample") !== "1")
    return path;
  const url = new URL(path, "http://mail.local");
  if (url.pathname !== "/home" && url.pathname !== "/") return path;
  if (url.searchParams.get("destination") === "calendar") return path;
  if (!url.searchParams.has("sample")) url.searchParams.set("sample", "1");
  return `${url.pathname}${url.search}${url.hash}`;
}

function viewFromPath(pathname: string): string {
  if (!pathname || pathname === "/") return "home";
  return pathname.replace(/^\/+/, "") || "home";
}

function pathFromView(view: string | undefined): string {
  if (!view || view === "home") return "/home";
  if (view === "mail") return "/home?destination=mail";
  if (view === "calendar") return "/home?destination=calendar";
  if (view === "settings") return buildSettingsRoute("app");
  return `/${view.replace(/^\/+/, "")}`;
}

export function routerPath(path: string): string {
  const basePath = appBasePath();
  if (!basePath) return path;
  if (path === basePath) return "/";
  if (path.startsWith(`${basePath}/`)) {
    return path.slice(basePath.length) || "/";
  }
  return path;
}

function calendarDate(
  value: string | null,
  timeZone: string | undefined,
): string {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = new Intl.DateTimeFormat("en-US", {
    ...(timeZone ? { timeZone } : {}),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") => {
    const value = parts.find((entry) => entry.type === type)?.value;
    if (!value) throw new Error(`Missing ${type} in calendar date.`);
    return value;
  };
  const year = part("year");
  const month = part("month");
  const day = part("day");
  return `${year}-${month}-${day}`;
}

function threadIdFromPath(pathname: string): string | undefined {
  let parts: string[];
  try {
    parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return undefined;
  }
  if (parts[0]?.includes("@")) parts.shift();
  if (
    (parts[0] === "inbox" || parts[0] === "label" || parts[0] === "search") &&
    parts[1]
  ) {
    parts.splice(0, 2);
  }
  return parts.length === 2 && parts[0] === "thread" && parts[1]
    ? parts[1]
    : undefined;
}
