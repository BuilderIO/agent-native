import { useT } from "@agent-native/core/client/i18n";
import type { ChatFirstAppItem } from "@agent-native/toolkit/app/chat/chat-first/types";
import { AppStageBadge } from "@agent-native/toolkit/app/shared";
import { IconPin, IconPinFilled, IconSettings } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import type { AppGroup, AppGroupKind } from "../../lib/app-groups";
import { AppMark } from "../app-mark";
import { ShellTooltip } from "./shell-tooltip";
import { SidebarSubgroup } from "./sidebar-section";

export interface AppGroupsNavProps {
  groups: readonly AppGroup<ChatFirstAppItem>[];
  pinnedIds: ReadonlySet<string>;
  /** The app open in the pane while no chat is open. */
  activeAppId?: string | undefined;
  /** Router target for managing a workspace's apps. */
  manageHref: string;
  /** A search is narrowing the rows: empty groups drop out instead of explaining. */
  searching: boolean;
  /** False while the app list is loading or failed, so no group claims to be empty. */
  listed: boolean;
  onOpenApp: (app: ChatFirstAppItem) => void;
  onTogglePinned?: ((appId: string) => void) | undefined;
}

export function AppGroupsNav({
  groups,
  pinnedIds,
  activeAppId,
  manageHref,
  searching,
  listed,
  onOpenApp,
  onTogglePinned,
}: AppGroupsNavProps) {
  const t = useT();
  const [folded, setFolded] = useState<ReadonlySet<AppGroupKind>>(new Set());
  const shown = searching
    ? groups.filter((group) => group.apps.length > 0)
    : groups;

  return (
    <>
      {shown.map((group) => (
        <SidebarSubgroup
          key={group.id}
          kind={group.kind}
          title={group.label}
          tooltip={
            group.kind === "pinned"
              ? t("mvpShell.pinnedGroupTooltip")
              : undefined
          }
          count={group.apps.length}
          open={searching || !folded.has(group.id)}
          onOpenChange={(open) =>
            setFolded((current) => {
              const next = new Set(current);
              if (open) next.delete(group.id);
              else next.add(group.id);
              return next;
            })
          }
          action={
            group.kind === "pinned" ? undefined : (
              <ShellTooltip label={t("mvpShell.manageGroupTooltip")}>
                <Link
                  to={manageHref}
                  className="dispatch-side-gear"
                  aria-label={t("mvpShell.manageGroup", { name: group.label })}
                >
                  <IconSettings aria-hidden="true" />
                </Link>
              </ShellTooltip>
            )
          }
        >
          {group.apps.length > 0 ? (
            <ul className="dispatch-side-list" role="list">
              {group.apps.map((app) => (
                <li key={app.id}>
                  <AppRow
                    app={app}
                    pinned={pinnedIds.has(app.id)}
                    active={app.id === activeAppId}
                    onOpen={onOpenApp}
                    onTogglePinned={onTogglePinned}
                  />
                </li>
              ))}
            </ul>
          ) : listed && group.emptyReason ? (
            <p className="dispatch-side-empty">
              {t(
                group.emptyReason === "all-pinned"
                  ? "mvpHome.emptyAllPinned"
                  : "mvpHome.emptyNoApps",
              )}
            </p>
          ) : null}
        </SidebarSubgroup>
      ))}
    </>
  );
}

function AppRow({
  app,
  pinned,
  active,
  onOpen,
  onTogglePinned,
}: {
  app: ChatFirstAppItem;
  pinned: boolean;
  active: boolean;
  onOpen: (app: ChatFirstAppItem) => void;
  onTogglePinned?: ((appId: string) => void) | undefined;
}) {
  const t = useT();
  return (
    <div
      className="dispatch-side-app"
      data-dispatch-app-row
      data-app-id={app.id}
    >
      <button
        type="button"
        className="dispatch-side-row"
        data-active={active ? "true" : undefined}
        aria-current={active ? "true" : undefined}
        onClick={() => onOpen(app)}
      >
        <AppMark
          id={app.id}
          name={app.name}
          icon={app.icon}
          color={app.color}
        />
        <span className="dispatch-side-row-title">{app.name}</span>
        <AppStageBadge appId={app.id} />
      </button>
      {onTogglePinned ? (
        <ShellTooltip label={t(pinned ? "mvpShell.unpin" : "mvpShell.pin")}>
          <button
            type="button"
            className="dispatch-side-pin"
            data-pinned={pinned ? "true" : undefined}
            aria-pressed={pinned}
            aria-label={t(pinned ? "mvpShell.unpinApp" : "mvpShell.pinApp", {
              name: app.name,
            })}
            onClick={() => onTogglePinned(app.id)}
          >
            {pinned ? (
              <IconPinFilled aria-hidden="true" />
            ) : (
              <IconPin aria-hidden="true" />
            )}
          </button>
        </ShellTooltip>
      ) : null}
    </div>
  );
}
