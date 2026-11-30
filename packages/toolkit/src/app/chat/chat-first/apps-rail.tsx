import {
  CHAT_FIRST_DEFAULT_APP_IDS,
  orderChatFirstAppIds,
  readChatFirstAppLayout,
  writeChatFirstAppLayout,
  type ChatFirstAppLayoutPreference,
} from "@agent-native/core/client/chat-first-state";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  SidebarGroup,
  SidebarGroupLabel,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconApps,
  IconChevronDown,
  IconChevronUp,
  IconPin,
  IconPlus,
} from "@tabler/icons-react";
import { memo, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  chatFirstActiveSurface,
  chatFirstAppIconState,
  type ChatFirstActiveSurface,
} from "./active-surface.js";
import { useChatFirstCopy } from "./copy.js";
import type {
  ChatFirstAppItem,
  ChatFirstAppIconRenderOptions,
  ChatFirstAppRailProps,
  ChatFirstCopy,
} from "./types.js";

export const CHAT_FIRST_APP_RAIL_SHOW_ALL_STORAGE_KEY =
  "agent-native:chat-first-app-rail-show-all:v1";

function readChatFirstAppRailShowAll(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(CHAT_FIRST_APP_RAIL_SHOW_ALL_STORAGE_KEY) ===
      "true"
    );
  } catch {
    // coercion-ok: localStorage is optional; false keeps the rail usable in-memory.
    return false;
  }
}

function writeChatFirstAppRailShowAll(showAllApps: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CHAT_FIRST_APP_RAIL_SHOW_ALL_STORAGE_KEY,
      String(showAllApps),
    );
  } catch {
    // coercion-ok: localStorage is optional; the in-memory toggle remains usable.
  }
}

function ChatFirstRailAppIcon({
  app,
  surface,
  renderIcon,
  grayscaleInactiveIcons,
}: {
  app: ChatFirstAppItem;
  surface: ChatFirstActiveSurface | undefined;
  grayscaleInactiveIcons: boolean;
  renderIcon: (
    app: ChatFirstAppItem,
    options?: ChatFirstAppIconRenderOptions,
  ) => ReactNode;
}) {
  const state = chatFirstAppIconState(surface, app.id);

  return (
    <span
      data-chat-first-app-icon
      className={cn(
        "transition-[filter]",
        grayscaleInactiveIcons && state.isInactive && "grayscale",
      )}
    >
      {renderIcon(app, state)}
    </span>
  );
}

function AppContextMenuContent({
  app,
  copy,
  index,
  onMove,
  onReloadApp,
  onRemoveApp,
  onTogglePinned,
  pinned,
  total,
}: {
  app: ChatFirstAppItem;
  copy: ChatFirstCopy;
  index: number;
  /**
   * Omitted when the host owns the order; pins then join the host's Pinned
   * section rather than the top of this list.
   */
  onMove?: (id: string, direction: -1 | 1) => void;
  onReloadApp?: (app: ChatFirstAppItem) => void;
  onRemoveApp?: (app: ChatFirstAppItem) => void;
  onTogglePinned: (id: string) => void;
  pinned: boolean;
  total: number;
}) {
  return (
    <ContextMenuContent>
      {app.href ? (
        <ContextMenuItem asChild>
          <a href={app.href} target="_blank" rel="noreferrer">
            {copy("openInNewTab")}
          </a>
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem onSelect={() => onTogglePinned(app.id)}>
        {onMove
          ? copy(pinned ? "removePinned" : "pinTop")
          : copy(pinned ? "unpinApp" : "pinApp", { name: app.name })}
      </ContextMenuItem>
      {onReloadApp ? (
        <ContextMenuItem onSelect={() => onReloadApp(app)}>
          {copy("reloadApp")}
        </ContextMenuItem>
      ) : null}
      {onMove ? (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            disabled={index === 0}
            onSelect={() => onMove(app.id, -1)}
          >
            {copy("moveUp")}
          </ContextMenuItem>
          <ContextMenuItem
            disabled={index === total - 1}
            onSelect={() => onMove(app.id, 1)}
          >
            {copy("moveDown")}
          </ContextMenuItem>
        </>
      ) : null}
      {onRemoveApp ? (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            onSelect={() => onRemoveApp(app)}
            className="text-destructive focus:text-destructive"
          >
            {copy("removeApp")}
          </ContextMenuItem>
        </>
      ) : null}
    </ContextMenuContent>
  );
}

function AppRows({
  apps,
  reorderable = true,
  defaultAppIds,
  surface,
  layout,
  onDragStart,
  onDrop,
  onDragEnd,
  onOpenApp,
  onReloadApp,
  onRemoveApp,
  onTogglePinned,
  onMove,
  renderIcon,
  grayscaleInactiveIcons,
  copy,
}: {
  apps: ChatFirstAppItem[];
  /** False keeps `apps` in the given order with no drag or move controls. */
  reorderable?: boolean;
  defaultAppIds?: readonly string[];
  surface: ChatFirstActiveSurface | undefined;
  layout: ChatFirstAppLayoutPreference;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
  onOpenApp: (app: ChatFirstAppItem) => void;
  onReloadApp?: ((app: ChatFirstAppItem) => void) | undefined;
  onRemoveApp?: ((app: ChatFirstAppItem) => void) | undefined;
  onTogglePinned: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  renderIcon: (
    app: ChatFirstAppItem,
    options?: ChatFirstAppIconRenderOptions,
  ) => ReactNode;
  grayscaleInactiveIcons: boolean;
  copy: ChatFirstCopy;
}) {
  const orderedIds = reorderable
    ? orderChatFirstAppIds(
        apps.map((app) => app.id),
        layout,
        defaultAppIds,
      )
    : apps.map((app) => app.id);
  const appsById = new Map(apps.map((app) => [app.id, app]));
  const orderedApps = orderedIds
    .map((id) => appsById.get(id))
    .filter((app): app is ChatFirstAppItem => Boolean(app));

  return (
    <ul className="space-y-1">
      {orderedApps.map((app) => {
        const active = chatFirstAppIconState(surface, app.id).isActive;
        const pinned = layout.pinnedIds.includes(app.id);
        const index = orderedApps.indexOf(app);
        return (
          <ContextMenu key={app.id}>
            <ContextMenuTrigger asChild>
              <li
                draggable={reorderable}
                data-chat-first-app
                data-app-id={app.id}
                className={cn(
                  "group flex h-8 w-full min-w-0 items-center gap-1 rounded-md px-0 text-sm",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
                onDragStart={
                  reorderable
                    ? (event) => {
                        event.dataTransfer.effectAllowed = "move";
                        onDragStart(app.id);
                      }
                    : undefined
                }
                onDragOver={
                  reorderable ? (event) => event.preventDefault() : undefined
                }
                onDrop={reorderable ? () => onDrop(app.id) : undefined}
                onDragEnd={reorderable ? onDragEnd : undefined}
              >
                <button
                  type="button"
                  className="flex h-full min-w-0 flex-1 items-center gap-2 px-2 text-start"
                  onClick={() => onOpenApp(app)}
                  onKeyDown={(event) => {
                    if (!reorderable || !event.altKey) return;
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      onMove(app.id, -1);
                    } else if (event.key === "ArrowDown") {
                      event.preventDefault();
                      onMove(app.id, 1);
                    }
                  }}
                  aria-keyshortcuts={
                    reorderable ? "Alt+ArrowUp Alt+ArrowDown" : undefined
                  }
                  aria-label={copy("openApp", { name: app.name })}
                >
                  <ChatFirstRailAppIcon
                    app={app}
                    surface={surface}
                    renderIcon={renderIcon}
                    grayscaleInactiveIcons={grayscaleInactiveIcons}
                  />
                  <span className="truncate">{app.name}</span>
                </button>
                <button
                  type="button"
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded text-sidebar-foreground/45 opacity-0 hover:bg-sidebar-accent hover:text-sidebar-foreground group-hover:opacity-100 focus-visible:opacity-100",
                    pinned && "text-sidebar-foreground/70 opacity-100",
                  )}
                  aria-label={copy(pinned ? "unpinApp" : "pinApp", {
                    name: app.name,
                  })}
                  aria-pressed={pinned}
                  onClick={() => onTogglePinned(app.id)}
                >
                  <IconPin
                    size={13}
                    strokeWidth={pinned ? 2.2 : 1.6}
                    aria-hidden="true"
                  />
                </button>
                <span className="sr-only">
                  {`${index + 1} of ${orderedApps.length}`}
                </span>
              </li>
            </ContextMenuTrigger>
            <AppContextMenuContent
              app={app}
              copy={copy}
              index={index}
              onMove={reorderable ? onMove : undefined}
              onReloadApp={onReloadApp}
              onRemoveApp={onRemoveApp}
              onTogglePinned={onTogglePinned}
              pinned={pinned}
              total={orderedApps.length}
            />
          </ContextMenu>
        );
      })}
    </ul>
  );
}

export const ChatFirstAppsRail = memo(function ChatFirstAppsRail({
  apps,
  sections,
  defaultAppIds,
  activeAppId,
  activeTab,
  loading = false,
  error,
  collapsed = false,
  grayscaleInactiveIcons = true,
  layout: controlledLayout,
  onLayoutChange,
  onLayoutError,
  onTogglePinned,
  onRetry,
  onOpenApp,
  onReloadApp,
  onRemoveApp,
  onOpenAllApps,
  onCreateApp,
  createAppTrigger,
  renderIcon,
  copy: copyProp,
}: ChatFirstAppRailProps) {
  const copy = useChatFirstCopy(copyProp);
  const [localLayout, setLocalLayout] = useState<ChatFirstAppLayoutPreference>(
    () => readChatFirstAppLayout(),
  );
  const layout = controlledLayout ?? localLayout;
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [showAllApps, setShowAllApps] = useState(() =>
    readChatFirstAppRailShowAll(),
  );
  const surface = chatFirstActiveSurface({ activeAppId, activeTab });

  useEffect(() => {
    writeChatFirstAppRailShowAll(showAllApps);
  }, [showAllApps]);

  const orderedApps = useMemo(() => {
    const orderedIds = orderChatFirstAppIds(
      apps.map((app) => app.id),
      layout,
      defaultAppIds,
    );
    const appsById = new Map(apps.map((app) => [app.id, app]));
    return orderedIds
      .map((id) => appsById.get(id))
      .filter((app): app is ChatFirstAppItem => Boolean(app));
  }, [apps, defaultAppIds, layout]);
  const visibleApps = useMemo(() => {
    if (showAllApps) return orderedApps;

    const defaultApps = orderedApps.slice(
      0,
      defaultAppIds?.length ?? CHAT_FIRST_DEFAULT_APP_IDS.length,
    );
    if (!activeAppId || defaultApps.some((app) => app.id === activeAppId)) {
      return defaultApps;
    }

    const activeApp = orderedApps.find((app) => app.id === activeAppId);
    return activeApp ? [...defaultApps, activeApp] : defaultApps;
  }, [activeAppId, defaultAppIds, orderedApps, showAllApps]);
  const hasMoreApps = orderedApps.length > visibleApps.length;
  const sectionRows = useMemo(() => {
    if (!sections) return null;
    const appsById = new Map(apps.map((app) => [app.id, app]));
    return sections.map((section) => ({
      section,
      apps: section.appIds
        .map((id) => appsById.get(id))
        .filter((app): app is ChatFirstAppItem => Boolean(app)),
    }));
  }, [apps, sections]);
  const collapsedApps = sectionRows
    ? sectionRows.flatMap((row) => row.apps)
    : visibleApps;
  const createTrigger =
    createAppTrigger ??
    (onCreateApp ? (
      <button
        type="button"
        className="flex size-6 items-center justify-center rounded text-sidebar-foreground/55 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        onClick={onCreateApp}
        aria-label={copy("createWorkspaceApp")}
        title={copy("createWorkspaceApp")}
      >
        <IconPlus size={14} aria-hidden="true" />
      </button>
    ) : null);

  function persistLayout(next: ChatFirstAppLayoutPreference) {
    setLocalLayout(next);
    onLayoutChange?.(next);
    const result = writeChatFirstAppLayout(next);
    if (!result.ok) onLayoutError?.(result.reason);
  }

  function togglePinned(appId: string) {
    if (onTogglePinned) {
      onTogglePinned(appId);
      return;
    }
    const pinnedIds = layout.pinnedIds.includes(appId)
      ? layout.pinnedIds.filter((id) => id !== appId)
      : [appId, ...layout.pinnedIds];
    persistLayout({ ...layout, pinnedIds });
  }

  function reorderApps(targetId: string) {
    if (!draggedAppId || draggedAppId === targetId) return;
    const currentOrder = orderChatFirstAppIds(
      apps.map((app) => app.id),
      layout,
      defaultAppIds,
    );
    const fromIndex = currentOrder.indexOf(draggedAppId);
    const toIndex = currentOrder.indexOf(targetId);
    if (fromIndex < 0 || toIndex < 0) return;
    const nextOrder = [...currentOrder];
    nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, draggedAppId);
    persistLayout({ ...layout, orderedIds: nextOrder });
    setDraggedAppId(null);
  }

  function moveApp(appId: string, direction: -1 | 1) {
    const currentOrder = orderChatFirstAppIds(
      apps.map((app) => app.id),
      layout,
      defaultAppIds,
    );
    const index = currentOrder.indexOf(appId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= currentOrder.length) return;
    const nextOrder = [...currentOrder];
    [nextOrder[index], nextOrder[nextIndex]] = [
      nextOrder[nextIndex],
      nextOrder[index],
    ];
    persistLayout({ ...layout, orderedIds: nextOrder });
  }

  if (collapsed) {
    return (
      <TooltipProvider>
        <section
          data-chat-first-apps-rail
          className="flex flex-col items-center gap-1 px-1.5 pt-2"
          aria-label={copy("workspaceApps")}
        >
          {loading && apps.length === 0
            ? [0, 1, 2].map((index) => (
                <Skeleton key={index} className="size-9 rounded-md" />
              ))
            : collapsedApps.map((app) => (
                <ContextMenu key={app.id}>
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                      <ContextMenuTrigger asChild>
                        <button
                          type="button"
                          data-chat-first-app
                          data-app-id={app.id}
                          className={cn(
                            "flex size-9 items-center justify-center rounded-md",
                            chatFirstAppIconState(surface, app.id).isActive
                              ? "bg-sidebar-accent text-sidebar-accent-foreground"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                          )}
                          onClick={() => onOpenApp(app)}
                          aria-label={copy("openApp", { name: app.name })}
                        >
                          <ChatFirstRailAppIcon
                            app={app}
                            surface={surface}
                            renderIcon={renderIcon}
                            grayscaleInactiveIcons={grayscaleInactiveIcons}
                          />
                        </button>
                      </ContextMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="right">{app.name}</TooltipContent>
                  </Tooltip>
                  <AppContextMenuContent
                    app={app}
                    copy={copy}
                    index={orderedApps.indexOf(app)}
                    onMove={sections ? undefined : moveApp}
                    onReloadApp={onReloadApp}
                    onRemoveApp={onRemoveApp}
                    onTogglePinned={togglePinned}
                    pinned={layout.pinnedIds.includes(app.id)}
                    total={orderedApps.length}
                  />
                </ContextMenu>
              ))}
          {onOpenAllApps ? (
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-chat-first-all-apps
                  className="flex size-9 items-center justify-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  onClick={onOpenAllApps}
                  aria-label={copy("allApps")}
                >
                  <IconApps size={16} aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">{copy("allApps")}</TooltipContent>
            </Tooltip>
          ) : null}
          {error ? (
            <span
              role="img"
              className="size-1.5 rounded-full bg-[hsl(var(--agent-kit-warning))]"
              title={error}
              aria-label={error}
            />
          ) : null}
        </section>
      </TooltipProvider>
    );
  }

  return (
    <section
      data-chat-first-apps-rail
      className={sectionRows ? "px-2" : "mt-3 px-2 pb-2 pt-2"}
      aria-label={copy("workspaceApps")}
    >
      {sectionRows ? null : (
        <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-medium text-sidebar-foreground/50">
          <span>{copy("workspaceApps")}</span>
          <span className="ml-auto">{createTrigger}</span>
        </div>
      )}
      {sectionRows ? (
        sectionRows.map(({ section, apps: sectionApps }) =>
          sectionApps.length > 0 || section.action || section.emptyLabel ? (
            <SidebarGroup
              key={section.id}
              role="group"
              aria-label={section.label}
              data-chat-first-app-section={section.id}
              className="px-0"
            >
              <SidebarGroupLabel className="gap-1.5">
                <span>{section.label}</span>
                {section.action ? (
                  <span className="ms-auto">{section.action}</span>
                ) : null}
              </SidebarGroupLabel>
              {loading && apps.length === 0 ? (
                <div className="space-y-0.5 px-2">
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-8 w-full rounded-md" />
                  ))}
                </div>
              ) : sectionApps.length === 0 ? (
                section.emptyLabel ? (
                  <p className="px-2 text-xs text-sidebar-foreground/55">
                    {section.emptyLabel}
                  </p>
                ) : null
              ) : (
                <AppRows
                  apps={sectionApps}
                  reorderable={false}
                  surface={surface}
                  layout={layout}
                  onDragStart={setDraggedAppId}
                  onDrop={reorderApps}
                  onDragEnd={() => setDraggedAppId(null)}
                  onOpenApp={onOpenApp}
                  onReloadApp={onReloadApp}
                  onRemoveApp={onRemoveApp}
                  onTogglePinned={togglePinned}
                  onMove={moveApp}
                  renderIcon={renderIcon}
                  grayscaleInactiveIcons={grayscaleInactiveIcons}
                  copy={copy}
                />
              )}
            </SidebarGroup>
          ) : null,
        )
      ) : loading && apps.length === 0 ? (
        <div className="space-y-0.5 px-2">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-8 w-full rounded-md" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="px-2">
          <p className="text-xs text-sidebar-foreground/55">
            {copy("noWorkspaceApps")}
          </p>
          {createAppTrigger ? (
            createTrigger
          ) : onCreateApp ? (
            <button
              type="button"
              className="mt-1 inline-flex h-6 items-center gap-1.5 rounded-md border border-sidebar-border px-2 text-xs text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              onClick={onCreateApp}
            >
              <IconPlus size={13} aria-hidden="true" />
              {copy("createApp")}
            </button>
          ) : (
            createTrigger
          )}
        </div>
      ) : (
        <AppRows
          apps={visibleApps}
          defaultAppIds={defaultAppIds}
          surface={surface}
          layout={layout}
          onDragStart={setDraggedAppId}
          onDrop={reorderApps}
          onDragEnd={() => setDraggedAppId(null)}
          onOpenApp={onOpenApp}
          onReloadApp={onReloadApp}
          onRemoveApp={onRemoveApp}
          onTogglePinned={togglePinned}
          onMove={moveApp}
          renderIcon={renderIcon}
          grayscaleInactiveIcons={grayscaleInactiveIcons}
          copy={copy}
        />
      )}
      {!sectionRows && (hasMoreApps || showAllApps) ? (
        <button
          type="button"
          className="mt-0.5 flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          onClick={() => setShowAllApps((value) => !value)}
        >
          {showAllApps ? (
            <IconChevronUp size={14} aria-hidden="true" />
          ) : (
            <IconChevronDown size={14} aria-hidden="true" />
          )}
          {showAllApps ? copy("showLess") : copy("showMore")}
        </button>
      ) : null}
      {onOpenAllApps ? (
        <div className="mt-1 border-t border-sidebar-border/60 pt-1">
          <button
            type="button"
            data-chat-first-all-apps
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs text-sidebar-foreground/55 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            onClick={onOpenAllApps}
          >
            <IconApps size={14} aria-hidden="true" />
            <span>{copy("allApps")}</span>
          </button>
        </div>
      ) : null}
      {error ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="agent-kit-tone-warning mt-1 flex items-center gap-1 px-2 text-[10px]"
              onClick={onRetry}
              aria-label={error}
            >
              <span className="size-1.5 rounded-full bg-[hsl(var(--agent-kit-warning))]" />
              {onRetry ? copy("retry") : copy("appsLoadError")}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{error}</TooltipContent>
        </Tooltip>
      ) : null}
    </section>
  );
});
