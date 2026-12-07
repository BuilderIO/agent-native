import { useT } from "@agent-native/core/client/i18n";
import type { ChatFirstAppItem } from "@agent-native/toolkit/app/chat/chat-first/types";
import {
  IconChartBar,
  IconLayoutSidebarLeftExpand,
  IconMessage,
  IconPlus,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router";

import type { AppGroup } from "../../lib/app-groups";
import { AppMark } from "../app-mark";
import type { SidebarFooterLink } from "./dispatch-sidebar";
import { ShellTooltip } from "./shell-tooltip";

export interface CollapsedRailProps {
  groups: readonly AppGroup<ChatFirstAppItem>[];
  /** Labels a pinned app with the group it comes from. */
  homeGroupLabel: (app: ChatFirstAppItem) => string;
  activeAppId?: string | undefined;
  chatsStatus: "running" | "unread" | null;
  settingsHref: string;
  usageHref: string;
  onExpand: () => void;
  onNewChat: () => void;
  onSearch: () => void;
  onShowChats: () => void;
  onOpenApp: (app: ChatFirstAppItem) => void;
  footerLinks: readonly SidebarFooterLink[];
  notifications?: ReactNode;
  account?: ReactNode;
}

/** The 56px rail the sidebar folds into. */
export function CollapsedRail({
  groups,
  homeGroupLabel,
  activeAppId,
  chatsStatus,
  settingsHref,
  usageHref,
  onExpand,
  onNewChat,
  onSearch,
  onShowChats,
  onOpenApp,
  footerLinks,
  notifications,
  account,
}: CollapsedRailProps) {
  const t = useT();
  const appsRef = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const measure = useCallback(() => {
    const node = appsRef.current;
    if (!node) return;
    setMoreBelow(node.scrollTop + node.clientHeight < node.scrollHeight - 2);
  }, []);
  useEffect(() => {
    measure();
    const node = appsRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [measure, groups]);

  const shown = groups.filter((group) => group.apps.length > 0);
  return (
    <div className="dispatch-shell dispatch-rail" data-dispatch-rail>
      <div className="dispatch-rail-top">
        <RailButton label={t("mvpShell.expandSidebar")} onClick={onExpand}>
          <IconLayoutSidebarLeftExpand
            className="rtl:-scale-x-100"
            aria-hidden="true"
          />
        </RailButton>
      </div>
      <div className="dispatch-rail-group">
        <RailButton label={t("mvpShell.newChat")} onClick={onNewChat}>
          <IconPlus aria-hidden="true" />
        </RailButton>
        <RailButton label={t("mvpShell.search")} onClick={onSearch}>
          <IconSearch aria-hidden="true" />
        </RailButton>
      </div>
      <span className="dispatch-rail-rule" aria-hidden="true" />
      <RailButton
        label={t("mvpShell.chats")}
        onClick={onShowChats}
        status={chatsStatus}
      >
        <IconMessage aria-hidden="true" />
      </RailButton>
      {shown.length > 0 ? (
        <span className="dispatch-rail-rule" aria-hidden="true" />
      ) : null}
      <div
        ref={appsRef}
        className="dispatch-rail-apps"
        data-more-below={moreBelow ? "true" : undefined}
        onScroll={measure}
      >
        {shown.map((group, index) => (
          <Fragment key={group.id}>
            {index > 0 ? (
              <span className="dispatch-rail-subrule" aria-hidden="true" />
            ) : null}
            {group.apps.map((app) => {
              const label =
                group.kind === "pinned"
                  ? t("mvpShell.appFromGroup", {
                      name: app.name,
                      group: homeGroupLabel(app),
                    })
                  : app.name;
              return (
                <RailButton
                  key={app.id}
                  appId={app.id}
                  label={label}
                  active={app.id === activeAppId}
                  onClick={() => onOpenApp(app)}
                >
                  <AppMark
                    id={app.id}
                    name={app.name}
                    icon={app.icon}
                    color={app.color}
                    size="md"
                  />
                </RailButton>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="dispatch-rail-group dispatch-rail-footer">
        <RailLink label={t("mvpShell.settings")} to={settingsHref}>
          <IconSettings aria-hidden="true" />
        </RailLink>
        <RailLink label={t("mvpShell.usage")} to={usageHref}>
          <IconChartBar aria-hidden="true" />
        </RailLink>
        {footerLinks.map((link) => (
          <RailLink key={link.id} label={link.label} to={link.to}>
            {link.icon}
          </RailLink>
        ))}
        {notifications}
        {account}
      </div>
    </div>
  );
}

function RailButton({
  appId,
  label,
  active = false,
  status = null,
  onClick,
  children,
}: {
  appId?: string;
  label: string;
  active?: boolean;
  status?: "running" | "unread" | null;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <ShellTooltip label={label} side="right">
      <button
        type="button"
        className="dispatch-rail-button"
        data-app-id={appId}
        data-active={active ? "true" : undefined}
        data-status={status ?? undefined}
        aria-label={label}
        aria-current={active ? "true" : undefined}
        onClick={onClick}
      >
        {children}
      </button>
    </ShellTooltip>
  );
}

function RailLink({
  label,
  to,
  children,
}: {
  label: string;
  to: string;
  children: ReactNode;
}) {
  return (
    <ShellTooltip label={label} side="right">
      <Link to={to} className="dispatch-rail-button" aria-label={label}>
        {children}
      </Link>
    </ShellTooltip>
  );
}
