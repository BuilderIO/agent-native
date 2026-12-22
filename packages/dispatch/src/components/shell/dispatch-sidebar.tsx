import type { ChatFirstAppLayoutPreference } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import type { ChatFirstAppItem } from "@agent-native/toolkit/app/chat/chat-first/types";
import {
  AgentNativeIcon,
  EnvironmentBadge,
} from "@agent-native/toolkit/app/shared";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChartBar,
  IconLayoutSidebar,
  IconLayoutSidebarLeftCollapse,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";

import { buildAppGroups, type AppGroup } from "../../lib/app-groups";
import type { WorkspaceAppsStatus } from "../../lib/workspace-app-layout";
import { CreateAppPopover } from "../create-app-popover";
import { AppGroupsNav } from "./app-groups-nav";
import { ChatList } from "./chat-list";
import type { ChatRowActions } from "./chat-row-menu";
import { CollapsedRail } from "./collapsed-rail";
import { ShellTooltip } from "./shell-tooltip";
import { SidebarSection } from "./sidebar-section";
import type { SidebarChat, SidebarChats } from "./use-sidebar-chats";

const NO_LAYOUT: ChatFirstAppLayoutPreference = {
  pinnedIds: [],
  orderedIds: [],
};
const SKELETON_ROWS = [0, 1, 2];

export interface DispatchSidebarProps {
  brandName: ReactNode;
  brandIcon?: ReactNode;
  brandHref: string;
  collapsed: boolean;
  /** Desktop: folds the sidebar into the rail and back. */
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** Phone drawer: closes it. */
  onClose?: (() => void) | undefined;
  chats: SidebarChats;
  /** The app each chat shows as its icon, by chat id. */
  chatAppMarks: ReadonlyMap<string, string>;
  onNewChat: () => void;
  onWatchChat?: ((chat: SidebarChat) => void) | undefined;
  apps: readonly ChatFirstAppItem[];
  appLayout?: ChatFirstAppLayoutPreference | undefined;
  appsStatus: WorkspaceAppsStatus;
  appsError?: string | null | undefined;
  /** The app open in the pane. */
  activeAppId?: string | undefined;
  onOpenApp: (app: ChatFirstAppItem) => void;
  onTogglePinned?: ((appId: string) => void) | undefined;
  onRefreshApps: () => void;
  /** Turns an app path into the router target the shell links to. */
  navTarget: (path: string) => string;
  /** The notifications bell and account menu, rendered in the footer and rail. */
  notifications?: ReactNode;
  account?: ReactNode;
}

/** Dispatch's chat-first sidebar: search, Chats, Apps, and its 56px rail. */
export function DispatchSidebar({
  brandName,
  brandIcon,
  brandHref,
  collapsed,
  onCollapsedChange,
  onClose,
  chats,
  chatAppMarks,
  onNewChat,
  onWatchChat,
  apps,
  appLayout = NO_LAYOUT,
  appsStatus,
  appsError,
  activeAppId,
  onOpenApp,
  onTogglePinned,
  onRefreshApps,
  navTarget,
  notifications,
  account,
}: DispatchSidebarProps) {
  const t = useT();
  const navigate = useNavigate();
  const history = useHistoryReach();
  const searchShortcut = useSearchShortcut();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [chatsOpen, setChatsOpen] = useState(true);
  const [appsOpen, setAppsOpen] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const chatsRef = useRef<HTMLElement>(null);
  const pending = useRef<"search" | "chats" | null>(null);

  const groups = useMemo(
    () =>
      buildAppGroups(apps, appLayout, {
        pinned: t("mvpHome.groupPinned"),
        workspace: t("mvpHome.groupWorkspace"),
        hosted: t("mvpHome.groupHosted"),
      }),
    [appLayout, apps, t],
  );
  const pinnedIds = useMemo(
    () => new Set(appLayout.pinnedIds),
    [appLayout.pinnedIds],
  );

  const needle = query.trim().toLowerCase();
  const visibleChats = needle
    ? chats.chats.filter((chat) => chat.title.toLowerCase().includes(needle))
    : chats.chats;
  const visibleGroups: AppGroup<ChatFirstAppItem>[] = needle
    ? groups.map((group) => ({
        ...group,
        apps: group.apps.filter((app) =>
          app.name.toLowerCase().includes(needle),
        ),
      }))
    : groups;

  useEffect(() => {
    if (collapsed || !pending.current) return;
    const target = pending.current;
    pending.current = null;
    if (target === "search") searchRef.current?.focus();
    else chatsRef.current?.scrollIntoView({ block: "nearest" });
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "k"
      ) {
        return;
      }
      if (!rootRef.current?.getClientRects().length) return;
      event.preventDefault();
      event.stopPropagation();
      if (collapsed) {
        pending.current = "search";
        onCollapsedChange?.(false);
        return;
      }
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [collapsed, onCollapsedChange]);

  const settingsHref = navTarget("/settings");
  // The same Usage page the account menu opens; Admin › Metrics stays in Admin.
  const usageHref = navTarget(buildSettingsRoute("usage"));
  const activeRowAppId = chats.activeId ? undefined : activeAppId;

  if (collapsed) {
    const expandTo = (target: "search" | "chats") => {
      pending.current = target;
      if (target === "chats") setChatsOpen(true);
      onCollapsedChange?.(false);
    };
    return (
      <CollapsedRail
        rootRef={rootRef}
        groups={groups}
        homeGroupLabel={(app) =>
          t(
            app.source === "builtin"
              ? "mvpHome.groupHosted"
              : "mvpHome.groupWorkspace",
          )
        }
        activeAppId={activeRowAppId}
        chatsStatus={
          chats.anyRunning ? "running" : chats.anyUnread ? "unread" : null
        }
        settingsHref={settingsHref}
        usageHref={usageHref}
        onExpand={() => onCollapsedChange?.(false)}
        onNewChat={onNewChat}
        onSearch={() => expandTo("search")}
        onShowChats={() => expandTo("chats")}
        onOpenApp={onOpenApp}
        notifications={notifications}
        account={account}
      />
    );
  }

  const rowActions: ChatRowActions = {
    togglePin: chats.togglePin,
    archive: chats.archive,
    remove: chats.remove,
    copyLink: chats.copyLink,
    watch: onWatchChat,
  };

  return (
    <div ref={rootRef} className="dispatch-shell dispatch-side">
      <div className="dispatch-side-top">
        {onClose ? (
          <ShellTooltip label={t("mvpShell.closeSidebar")} side="bottom">
            <button
              type="button"
              className="dispatch-side-ib"
              aria-label={t("mvpShell.closeSidebar")}
              onClick={onClose}
            >
              <IconLayoutSidebar aria-hidden="true" />
            </button>
          </ShellTooltip>
        ) : null}
        <div className="dispatch-side-brand-group">
          <Link to={brandHref} className="dispatch-side-brand">
            {brandIcon ?? (
              <AgentNativeIcon
                aria-hidden="true"
                className="dispatch-side-brand-mark"
              />
            )}
            <span className="dispatch-side-brand-name">{brandName}</span>
          </Link>
          <EnvironmentBadge placement="inline" appId="dispatch" />
        </div>
        {onCollapsedChange ? (
          <ShellTooltip label={t("mvpShell.collapseSidebar")} side="bottom">
            <button
              type="button"
              className="dispatch-side-ib"
              aria-label={t("mvpShell.collapseSidebar")}
              onClick={() => onCollapsedChange(true)}
            >
              <IconLayoutSidebarLeftCollapse
                className="rtl:-scale-x-100"
                aria-hidden="true"
              />
            </button>
          </ShellTooltip>
        ) : null}
        <ShellTooltip label={t("mvpShell.back")} side="bottom">
          <button
            type="button"
            className="dispatch-side-ib"
            aria-label={t("mvpShell.back")}
            disabled={!history.back}
            onClick={() => void navigate(-1)}
          >
            <IconArrowLeft className="rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </ShellTooltip>
        <ShellTooltip label={t("mvpShell.forward")} side="bottom">
          <button
            type="button"
            className="dispatch-side-ib"
            aria-label={t("mvpShell.forward")}
            disabled={!history.forward}
            onClick={() => void navigate(1)}
          >
            <IconArrowRight className="rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </ShellTooltip>
      </div>

      <div className="dispatch-side-search">
        <label className="dispatch-side-field">
          <IconSearch aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            placeholder={t("mvpShell.searchPlaceholder")}
            aria-label={t("mvpShell.searchLabel")}
            aria-keyshortcuts={searchShortcut?.keys}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                setQuery("");
              }
            }}
          />
          {searchShortcut ? (
            <kbd className="dispatch-side-kbd" aria-hidden="true">
              {t(searchShortcut.label)}
            </kbd>
          ) : null}
        </label>
      </div>

      <div className="dispatch-side-scroll">
        <SidebarSection
          id="chats"
          ref={chatsRef}
          title={t("mvpShell.chats")}
          open={chatsOpen || Boolean(needle)}
          onOpenChange={setChatsOpen}
          action={
            <ShellTooltip label={t("mvpShell.newChat")}>
              <button
                type="button"
                className="dispatch-side-ib dispatch-side-ib-sm"
                aria-label={t("mvpShell.newChat")}
                onClick={onNewChat}
              >
                <IconPlus aria-hidden="true" />
              </button>
            </ShellTooltip>
          }
        >
          {chats.error ? (
            <div className="dispatch-side-empty" role="alert">
              {chats.error}{" "}
              <button
                type="button"
                className="dispatch-side-inline-action"
                onClick={() => void chats.refresh()}
              >
                {t("mvpShell.retry")}
              </button>
            </div>
          ) : null}
          {chats.loading && chats.chats.length === 0 ? (
            <SkeletonRows />
          ) : visibleChats.length > 0 ? (
            <ChatList
              chats={visibleChats}
              activeId={chats.activeId}
              appMarks={chatAppMarks}
              apps={apps}
              actions={rowActions}
              rename={chats.rename}
              onOpen={chats.open}
            />
          ) : chats.error ? null : (
            <p className="dispatch-side-empty">
              {t(needle ? "mvpShell.noMatchingChats" : "mvpShell.noChats")}
            </p>
          )}
          {chats.hasMore && !needle ? (
            <button
              type="button"
              className="dispatch-side-more"
              disabled={chats.loadingMore}
              onClick={chats.loadMore}
            >
              {t(
                chats.loadingMore
                  ? "mvpShell.loadingMore"
                  : "mvpShell.loadMore",
              )}
            </button>
          ) : null}
        </SidebarSection>

        <span className="dispatch-side-rule" aria-hidden="true" />

        <SidebarSection
          id="apps"
          title={t("mvpShell.apps")}
          open={appsOpen || Boolean(needle)}
          onOpenChange={setAppsOpen}
          action={
            <CreateAppPopover
              align="end"
              trigger={
                <button
                  type="button"
                  className="dispatch-side-ib dispatch-side-ib-sm"
                  aria-label={t("mvpShell.createApp")}
                  title={t("mvpShell.createApp")}
                >
                  <IconPlus aria-hidden="true" />
                </button>
              }
            />
          }
        >
          {appsError ? (
            <div className="dispatch-side-empty" role="alert">
              {appsError}{" "}
              <button
                type="button"
                className="dispatch-side-inline-action"
                onClick={onRefreshApps}
              >
                {t("mvpShell.retry")}
              </button>
            </div>
          ) : null}
          {appsStatus === "loading" && apps.length === 0 ? (
            <SkeletonRows />
          ) : (
            <AppGroupsNav
              groups={visibleGroups}
              pinnedIds={pinnedIds}
              activeAppId={activeRowAppId}
              manageHref={navTarget("/apps")}
              searching={Boolean(needle)}
              listed={appsStatus === "ready"}
              onOpenApp={onOpenApp}
              onTogglePinned={onTogglePinned}
            />
          )}
        </SidebarSection>
      </div>

      <div
        className="dispatch-side-footer"
        data-dispatch-sidebar-footer="chat-first"
      >
        <ShellTooltip label={t("mvpShell.settings")}>
          <Link
            to={settingsHref}
            className="dispatch-side-ib"
            aria-label={t("mvpShell.settings")}
          >
            <IconSettings aria-hidden="true" />
          </Link>
        </ShellTooltip>
        <ShellTooltip label={t("mvpShell.usage")}>
          <Link
            to={usageHref}
            className="dispatch-side-ib"
            aria-label={t("mvpShell.usage")}
          >
            <IconChartBar aria-hidden="true" />
          </Link>
        </ShellTooltip>
        {notifications}
        <span className="dispatch-side-spacer" />
        <ShellTooltip label={t("mvpShell.refresh")}>
          <button
            type="button"
            className="dispatch-side-ib"
            aria-label={t("mvpShell.refresh")}
            onClick={() => {
              onRefreshApps();
              void chats.refresh();
            }}
          >
            <IconRefresh aria-hidden="true" />
          </button>
        </ShellTooltip>
        {account}
      </div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="dispatch-side-list" aria-hidden="true">
      {SKELETON_ROWS.map((row) => (
        <div key={row} className="dispatch-side-skeleton" />
      ))}
    </div>
  );
}

function useHistoryReach(): { back: boolean; forward: boolean } {
  const location = useLocation();
  const navigationType = useNavigationType();
  const furthest = useRef(0);
  const [reach, setReach] = useState({ back: false, forward: false });
  useEffect(() => {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx;
    if (typeof idx !== "number") {
      setReach({ back: false, forward: false });
      return;
    }
    furthest.current =
      navigationType === "POP" ? Math.max(furthest.current, idx) : idx;
    setReach({ back: idx > 0, forward: idx < furthest.current });
  }, [location.key, navigationType]);
  return reach;
}

function useSearchShortcut(): {
  label: "mvpShell.searchShortcutMac" | "mvpShell.searchShortcutOther";
  keys: string;
} | null {
  const [apple, setApple] = useState<boolean | null>(null);
  useEffect(() => {
    setApple(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);
  if (apple === null) return null;
  return apple
    ? { label: "mvpShell.searchShortcutMac", keys: "Meta+K" }
    : { label: "mvpShell.searchShortcutOther", keys: "Control+K" };
}
