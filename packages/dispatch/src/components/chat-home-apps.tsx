import { useT } from "@agent-native/core/client/i18n";
import { AppStageBadge } from "@agent-native/toolkit/app/shared";
import { IconButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconPin, IconPinFilled, IconSettings } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { type AppGroup, buildAppGroups } from "../lib/app-groups";
import { useWorkspaceAppLayout } from "../lib/workspace-app-layout";
import type { WorkspaceAppSummary } from "../lib/workspace-apps";
import { ActionQueryError } from "./action-query-error";
import { AppMark } from "./app-mark";
import {
  dispatchNavLinkTarget,
  useDispatchWorkspaceAppLauncher,
} from "./layout/Layout";
import {
  WorkspaceAppSearch,
  WorkspaceAppSearchEmpty,
} from "./workspace-app-search";

interface HomeApp {
  id: string;
  name: string;
  icon?: string | undefined;
  source?: WorkspaceAppSummary["source"];
  description?: string | undefined;
  app: WorkspaceAppSummary;
}

/** The home screen's app grid: Apps, then each group's tiles. */
export function DispatchChatHomeApps() {
  const t = useT();
  const launcher = useDispatchWorkspaceAppLauncher();
  const { layout, togglePinned } = useWorkspaceAppLayout();
  const [query, setQuery] = useState("");
  const groups = useMemo(
    () =>
      buildAppGroups<HomeApp>(
        (launcher?.workspaceApps ?? []).map((app) => ({
          id: app.id,
          name: app.name,
          icon: app.icon,
          source: app.source,
          app,
          description: app.defaultDescriptionKey
            ? t(app.defaultDescriptionKey)
            : app.description,
        })),
        layout,
        {
          pinned: t("mvpHome.groupPinned"),
          workspace: t("mvpHome.groupWorkspace"),
          hosted: t("mvpHome.groupHosted"),
        },
      ),
    [launcher?.workspaceApps, layout, t],
  );
  if (!launcher) return null;

  if (launcher.workspaceAppsStatus === "error") {
    return (
      <section className="dispatch-home-apps">
        <ActionQueryError
          error={launcher.error}
          onRetry={launcher.retry}
          queryName={launcher.errorQueryName}
        />
      </section>
    );
  }

  const term = query.trim().toLowerCase();
  const visible = term
    ? groups
        .map((group) => ({
          ...group,
          apps: group.apps.filter((app) =>
            [app.name, app.description, group.label].some((value) =>
              value?.toLowerCase().includes(term),
            ),
          ),
        }))
        .filter((group) => group.apps.length > 0)
    : groups;
  const pinnedIds = new Set(layout.pinnedIds);
  return (
    <section
      className="dispatch-home-apps"
      aria-labelledby="dispatch-home-apps-heading"
    >
      {launcher.error ? (
        <ActionQueryError
          error={launcher.error}
          onRetry={launcher.retry}
          queryName={launcher.errorQueryName}
        />
      ) : null}
      <div className="dispatch-home-apps__tools">
        <h2
          id="dispatch-home-apps-heading"
          className="dispatch-home-apps__heading"
        >
          {t("mvpHome.appsHeading")}
        </h2>
        <WorkspaceAppSearch
          query={query}
          onQueryChange={setQuery}
          className="w-60 max-w-[68%]"
        />
      </div>
      {launcher.workspaceAppsStatus === "loading" ? (
        <HomeAppsSkeleton />
      ) : term && !visible.length ? (
        <WorkspaceAppSearchEmpty query={query} onClear={() => setQuery("")} />
      ) : (
        visible.map((group) => (
          <HomeAppGroup
            key={group.id}
            group={group}
            isPinned={(id) => pinnedIds.has(id.toLowerCase())}
            onOpen={(row) =>
              launcher.openApp({
                id: row.app.id,
                name: row.app.name,
                source: row.app.source ?? "workspace",
              })
            }
            onTogglePinned={(row) => togglePinned(row.id)}
          />
        ))
      )}
    </section>
  );
}

function HomeAppGroup({
  group,
  isPinned,
  onOpen,
  onTogglePinned,
}: {
  group: AppGroup<HomeApp>;
  isPinned: (id: string) => boolean;
  onOpen: (row: HomeApp) => void;
  onTogglePinned: (row: HomeApp) => void;
}) {
  const t = useT();
  const labelId = `dispatch-home-apps-${group.id}`;
  return (
    <div
      className="dispatch-home-apps__group"
      role="group"
      aria-labelledby={labelId}
    >
      <div className="dispatch-home-apps__label">
        <span id={labelId}>{group.label}</span>
        {group.kind === "pinned" ? null : (
          <Tooltip>
            <TooltipTrigger
              render={
                <IconButtonLink
                  size="sm"
                  variant="ghost"
                  color="gray"
                  aria-label={t("mvpHome.manageApps")}
                  className="text-dispatch-faint hover:text-foreground"
                  render={<Link to={dispatchNavLinkTarget("/apps")} />}
                >
                  <IconSettings size={12} aria-hidden="true" />
                </IconButtonLink>
              }
            />
            <TooltipPopup side="bottom">{t("mvpHome.manageApps")}</TooltipPopup>
          </Tooltip>
        )}
      </div>
      {group.apps.length === 0 ? (
        <p className="dispatch-home-apps__empty">
          {group.emptyReason === "all-pinned"
            ? t("mvpHome.emptyAllPinned")
            : t("mvpHome.emptyNoApps")}
        </p>
      ) : (
        <ul className="dispatch-home-apps__grid">
          {group.apps.map((row) => (
            <HomeAppTile
              key={row.id}
              row={row}
              pinned={isPinned(row.id)}
              onOpen={() => onOpen(row)}
              onTogglePinned={() => onTogglePinned(row)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function HomeAppTile({
  row,
  pinned,
  onOpen,
  onTogglePinned,
}: {
  row: HomeApp;
  pinned: boolean;
  onOpen: () => void;
  onTogglePinned: () => void;
}) {
  const t = useT();
  const PinIcon = pinned ? IconPinFilled : IconPin;
  const pinLabel = t(pinned ? "mvpHome.unpinApp" : "mvpHome.pinApp", {
    name: row.name,
  });
  const togglePin = () => {
    onTogglePinned();
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) {
        return;
      }
      document
        .querySelector<HTMLElement>(
          `[data-home-pin-app-id="${CSS.escape(row.id)}"]`,
        )
        ?.focus();
    });
  };
  return (
    <li className="dispatch-home-app" data-pinned={pinned || undefined}>
      <button
        type="button"
        className="dispatch-home-app__open"
        onClick={onOpen}
      >
        <AppMark id={row.id} name={row.name} icon={row.icon} size="lg" />
        <span className="dispatch-home-app__text">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="dispatch-home-app__name">{row.name}</span>
            <AppStageBadge appId={row.id} />
          </span>
          {row.description ? (
            <span className="dispatch-home-app__description">
              {row.description}
            </span>
          ) : null}
        </span>
      </button>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              className="dispatch-home-app__pin"
              aria-label={pinLabel}
              aria-pressed={pinned}
              data-home-pin-app-id={row.id}
              onClick={togglePin}
            >
              <PinIcon size={14} aria-hidden="true" />
            </button>
          }
        />
        <TooltipPopup side="bottom">
          {t(pinned ? "mvpHome.unpin" : "mvpHome.pin")}
        </TooltipPopup>
      </Tooltip>
    </li>
  );
}

const PLACEHOLDER_NAME = "\u00a0".repeat(16);
const PLACEHOLDER_DESCRIPTION = "\u00a0".repeat(36);

function HomeAppsSkeleton() {
  return (
    <ul className="dispatch-home-apps__grid" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <li key={index} className="dispatch-home-app">
          <div className="dispatch-home-app__open">
            <Skeleton>
              <span className="dispatch-home-app__mark-placeholder" />
            </Skeleton>
            <span className="dispatch-home-app__text">
              <Skeleton>
                <span className="dispatch-home-app__name">
                  {PLACEHOLDER_NAME}
                </span>
              </Skeleton>
              <Skeleton>
                <span className="dispatch-home-app__description">
                  {PLACEHOLDER_DESCRIPTION}
                </span>
              </Skeleton>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
