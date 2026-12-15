import { appPath } from "@agent-native/core/client/api-path";
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  contentRecentHref,
  contentRecentTargetKey,
  defaultContentSidebarSections,
  type ContentRecentResult,
  type ContentSidebarSections,
  type ContentSidebarSectionId,
} from "@shared/content-personal-navigation";
import {
  IconChevronDown,
  IconChevronRight,
  IconClock,
  IconDots,
  IconFiles,
  IconPin,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEventHandler,
  type ReactNode,
} from "react";
import { Link } from "react-router";

import { QueryErrorState } from "@/components/QueryErrorState";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  setCachedRecentPinnedState,
  useContentRecent,
  useRemoveContentRecent,
} from "@/hooks/use-content-recent";
import {
  SIDEBAR_SECTION_ROW_LIMIT,
  sectionRowsHint,
  type SidebarLayoutHint,
} from "@/lib/sidebar-layout-hint";
import { startupAnchor } from "@/lib/startup-timing";
import { cn } from "@/lib/utils";

import { contentSpaceActionArgs } from "./select-content-space";
import { SidebarDrawerList, useSidebarDrawer } from "./sidebar-drawer";
import {
  SidebarReorderProvider,
  useSidebarReorderItem,
  type SidebarReorderLabels,
} from "./sidebar-reorder";
import {
  SidebarNavigationRow,
  SidebarRowsSkeleton,
  sidebarDrawerRowTitleClassName,
  sidebarDrawerShowMoreClassName,
  sidebarShowMoreClassName,
} from "./SidebarNavigationRow";
import {
  SidebarPageMenu,
  SidebarRowActions,
  sidebarDrawerRowEndPaddingClassName,
  sidebarPageLinks,
  sidebarRowTitleFadeClassName,
} from "./SidebarRowActions";

const DRAWER_TAB_KEY = "content-sidebar-drawer-tab";

const SECTION_ICONS = {
  pinned: IconPin,
  recent: IconClock,
  files: IconFiles,
} satisfies Record<ContentSidebarSectionId, unknown>;

function readDrawerTab(): ContentSidebarSectionId {
  try {
    const stored = window.localStorage.getItem(DRAWER_TAB_KEY);
    if (stored === "pinned" || stored === "recent") return stored;
  } catch (error) {
    console.warn("Could not read the sidebar's last tab", error);
  }
  return "files";
}

function rememberDrawerTab(tab: ContentSidebarSectionId) {
  try {
    window.localStorage.setItem(DRAWER_TAB_KEY, tab);
  } catch (error) {
    console.warn("Could not remember the sidebar's tab", error);
  }
}

function SidebarSectionTabs({
  tabs,
  selected,
  labels,
  idPrefix,
  onSelect,
}: {
  tabs: ContentSidebarSectionId[];
  selected: ContentSidebarSectionId;
  labels: Record<ContentSidebarSectionId, string>;
  idPrefix: string;
  onSelect: (tab: ContentSidebarSectionId) => void;
}) {
  const t = useT();
  const buttons = useRef(new Map<ContentSidebarSectionId, HTMLButtonElement>());
  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    tab: ContentSidebarSectionId,
  ) => {
    const index = tabs.indexOf(tab);
    const move = (next: number) => {
      event.preventDefault();
      const wrapped = (next + tabs.length) % tabs.length;
      const target = tabs.find((_, i) => i === wrapped);
      if (!target) return;
      onSelect(target);
      buttons.current.get(target)?.focus();
    };
    if (event.key === "ArrowRight") move(index + 1);
    else if (event.key === "ArrowLeft") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(tabs.length - 1);
  };
  return (
    <div
      role="tablist"
      aria-label={t("sidebar.sections")}
      className="grid min-w-0 auto-cols-fr grid-flow-col gap-0.5 rounded-lg border border-border p-0.5"
    >
      {tabs.map((tab) => {
        const Icon = SECTION_ICONS[tab];
        const active = tab === selected;
        return (
          <button
            key={tab}
            ref={(element) => {
              if (element) buttons.current.set(tab, element);
              else buttons.current.delete(tab);
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab}`}
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel`}
            className={cn(
              "flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active &&
                "bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:text-sidebar-accent-foreground",
            )}
            onClick={() => onSelect(tab)}
            onKeyDown={(event) => handleKeyDown(event, tab)}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{labels[tab]}</span>
          </button>
        );
      })}
    </div>
  );
}

function RecentSidebarRow({
  entry,
  active,
  onNavigate,
  onToggleFavorite,
  onRemove,
}: {
  entry: ContentRecentResult;
  active: boolean;
  onNavigate?: (() => void) | undefined;
  onToggleFavorite?:
    | ((documentId: string, isFavorite: boolean) => void)
    | undefined;
  onRemove: (target: ContentRecentResult["target"]) => void;
}) {
  const t = useT();
  const drawer = useSidebarDrawer();
  const title = entry.title || t("sidebar.untitled");
  const pinned = entry.isFavorite;
  return (
    <div className="group relative min-w-0">
      <SidebarNavigationRow
        to={contentRecentHref(entry.target)}
        icon={entry.icon}
        active={active}
        onClick={onNavigate}
        title={entry.viewName ? `${title} · ${entry.viewName}` : title}
        className={cn(
          !active && "group-hover:bg-sidebar-accent/60",
          drawer && sidebarDrawerRowEndPaddingClassName,
        )}
      >
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5",
            !drawer && sidebarRowTitleFadeClassName(1),
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1",
              drawer ? sidebarDrawerRowTitleClassName : "truncate",
            )}
          >
            {title}
          </span>
          {entry.viewName && (
            <span
              className={cn(
                "truncate text-muted-foreground",
                drawer && "max-w-[40%]",
              )}
            >
              {entry.viewName}
            </span>
          )}
        </span>
      </SidebarNavigationRow>
      <SidebarRowActions>
        <SidebarPageMenu
          documentId={entry.target.documentId}
          title={title}
          href={appPath(contentRecentHref(entry.target))}
          shareLink={
            sidebarPageLinks(entry.target.documentId, {
              localFile:
                entry.target.documentId.startsWith("local-file:") ||
                entry.target.documentId.startsWith("local-folder:"),
            }).shareLink
          }
          pinned={pinned}
          onTogglePin={
            onToggleFavorite && pinned !== undefined
              ? () => onToggleFavorite(entry.target.documentId, !pinned)
              : undefined
          }
          onRemoveFromRecent={() => onRemove(entry.target)}
        />
      </SidebarRowActions>
    </div>
  );
}

// Sections draw from the first frame. Until the saved settings, Pinned, and
// Recent arrive, each section holds the size this browser last drew for it, so
// whichever read lands first fills its own section without moving the rest.
export function PersonalSidebarSections({
  renderPinned,
  pinnedCount,
  pinnedError,
  renderFiles,
  spaceId,
  activeDocumentId,
  onNavigate,
  onToggleFavorite,
  reorderLabels,
  seeAllHrefs,
  layoutHint,
  onLayoutShown,
}: {
  renderPinned: (limit: number) => ReactNode;
  /** Null until Pinned has loaded. */
  pinnedCount: number | null;
  pinnedError: boolean;
  renderFiles: () => ReactNode;
  /** Null until the spaces arrive. */
  spaceId: string | null;
  activeDocumentId?: string | null;
  onNavigate?: (() => void) | undefined;
  onToggleFavorite?: (documentId: string, isFavorite: boolean) => void;
  reorderLabels: SidebarReorderLabels;
  seeAllHrefs: Record<ContentSidebarSectionId, string> | null;
  layoutHint: SidebarLayoutHint;
  onLayoutShown: (shown: SidebarLayoutHint) => void;
}) {
  const t = useT();
  const drawer = useSidebarDrawer();
  const tabIdPrefix = useId();
  const [drawerTab, setDrawerTab] = useState(() =>
    drawer ? readDrawerTab() : "files",
  );
  const queryClient = useQueryClient();
  const stateArgs = contentSpaceActionArgs(spaceId);
  const state = useActionQuery("get-content-sidebar-state", stateArgs, {
    enabled: Boolean(stateArgs),
  });
  const recent = useContentRecent(spaceId ?? undefined, {
    enabled: Boolean(spaceId),
  });
  const removeRecent = useRemoveContentRecent();
  const update = useActionMutation("update-content-sidebar-state", {
    skipActionQueryInvalidation: true,
  });
  const [optimisticBySpace, setOptimisticBySpace] = useState(
    () => new Map<string, ContentSidebarSections>(),
  );
  const pendingBySpace = useRef(new Map<string, number>());
  const queueBySpace = useRef(new Map<string, Promise<unknown>>());
  const [limits, setLimits] = useState({
    pinned: SIDEBAR_SECTION_ROW_LIMIT,
    recent: SIDEBAR_SECTION_ROW_LIMIT,
  });
  useEffect(
    () =>
      setLimits({
        pinned: SIDEBAR_SECTION_ROW_LIMIT,
        recent: SIDEBAR_SECTION_ROW_LIMIT,
      }),
    [spaceId],
  );
  const savedSections = state.data
    ? (state.data.state?.sections ?? defaultContentSidebarSections())
    : undefined;
  const sections =
    (spaceId ? optimisticBySpace.get(spaceId) : undefined) ??
    savedSections ??
    layoutHint.sections ??
    defaultContentSidebarSections();
  const recentCount = recent.data?.entries.length;
  const savedSectionsKey = savedSections ? JSON.stringify(savedSections) : null;
  useEffect(() => {
    if (savedSections) onLayoutShown({ sections: savedSections });
    // The key changes exactly when the saved sections do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedSectionsKey]);
  useEffect(() => {
    if (pinnedCount !== null) {
      onLayoutShown({ pinned: sectionRowsHint(pinnedCount) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedCount]);
  useEffect(() => {
    if (recentCount !== undefined) {
      onLayoutShown({ recent: sectionRowsHint(recentCount) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentCount]);
  function save(next: ContentSidebarSections) {
    if (!spaceId) return;
    onLayoutShown({ sections: next });
    const targetSpaceId = spaceId;
    const targetStateKey = [
      "action",
      "get-content-sidebar-state",
      contentSpaceActionArgs(targetSpaceId),
    ];
    setOptimisticBySpace((current) => {
      const updated = new Map(current);
      updated.set(targetSpaceId, next);
      return updated;
    });
    pendingBySpace.current.set(
      targetSpaceId,
      (pendingBySpace.current.get(targetSpaceId) ?? 0) + 1,
    );
    const queued = (
      queueBySpace.current.get(targetSpaceId) ?? Promise.resolve()
    )
      .catch(() => undefined)
      .then(async () => {
        try {
          const saved = await update.mutateAsync({
            version: 2,
            spaceId: targetSpaceId,
            sections: next,
          });
          queryClient.setQueryData(targetStateKey, saved);
        } catch (error) {
          reportWriteFailure(error, {
            label: t("sidebar.failedSaveSidebarState"),
          });
          throw error;
        } finally {
          const pending = (pendingBySpace.current.get(targetSpaceId) ?? 1) - 1;
          if (pending > 0) {
            pendingBySpace.current.set(targetSpaceId, pending);
          } else {
            pendingBySpace.current.delete(targetSpaceId);
            setOptimisticBySpace((current) => {
              const updated = new Map(current);
              updated.delete(targetSpaceId);
              return updated;
            });
          }
        }
      });
    queueBySpace.current.set(targetSpaceId, queued);
    void queued.catch(() => undefined);
  }
  function change(
    id: ContentSidebarSectionId,
    patch: Partial<ContentSidebarSections["pinned"]>,
  ) {
    save({ ...sections, [id]: { ...sections[id], ...patch } });
  }
  const labels = {
    pinned: t("sidebar.pinned"),
    recent: t("sidebar.recent"),
    files: t("sidebar.files"),
  };
  const hideEmptyPinned = pinnedCount === 0 && !pinnedError;
  const renderedSections = sections.order.filter(
    (id) => id !== "pinned" || !hideEmptyPinned,
  );
  function canShowMore(id: "pinned" | "recent") {
    const count = id === "pinned" ? (pinnedCount ?? 0) : (recentCount ?? 0);
    if (limits[id] >= 50) return false;
    return count > limits[id];
  }
  // Until a section's rows load it holds what it last drew: its rows, its
  // "Show more" row, or Recent's one-line empty note.
  function sectionPlaceholder(id: "pinned" | "recent") {
    const hint = layoutHint[id];
    if (id === "recent" && hint?.rows === 0) {
      return <div aria-hidden="true" className="h-6" />;
    }
    return <SidebarRowsSkeleton rows={hint?.rows ?? 3} more={hint?.more} />;
  }
  function renderSectionList(id: "pinned" | "recent") {
    const showMoreClassName = cn(
      sidebarShowMoreClassName,
      "grid-cols-[0.25rem_1.75rem_minmax(0,1fr)]",
      drawer &&
        cn(
          sidebarDrawerShowMoreClassName,
          "grid-cols-[0.75rem_1.25rem_minmax(0,1fr)]",
        ),
    );
    return (
      <>
        {id === "pinned" ? (
          pinnedCount === null ? (
            sectionPlaceholder("pinned")
          ) : drawer && hideEmptyPinned ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">
              {t("sidebar.noPinnedItems")}
            </p>
          ) : (
            renderPinned(limits.pinned)
          )
        ) : recent.isError ? (
          <QueryErrorState
            compact
            onRetry={() => void recent.refetch()}
            retrying={recent.isFetching}
          />
        ) : recentCount === undefined ? (
          sectionPlaceholder("recent")
        ) : recent.data?.entries.length ? (
          <nav
            aria-label={labels.recent}
            className={cn(
              "grid min-w-0 gap-0.5 overflow-x-hidden py-1 ps-1",
              drawer && "gap-0 py-0 ps-0",
            )}
          >
            {recent.data.entries.slice(0, limits.recent).map((entry) => (
              <RecentSidebarRow
                key={contentRecentTargetKey(entry.target)}
                entry={entry}
                active={
                  !!activeDocumentId &&
                  entry.target.documentId === activeDocumentId
                }
                onNavigate={onNavigate}
                onToggleFavorite={
                  onToggleFavorite
                    ? (documentId, isFavorite) => {
                        setCachedRecentPinnedState(
                          queryClient,
                          documentId,
                          isFavorite,
                        );
                        onToggleFavorite(documentId, isFavorite);
                      }
                    : undefined
                }
                onRemove={removeRecent}
              />
            ))}
          </nav>
        ) : (
          <p
            className={cn(
              "px-2 py-1 text-xs text-muted-foreground",
              drawer && "px-3 py-3 text-sm",
            )}
          >
            {t("sidebar.noRecentVisits")}
          </p>
        )}
        {canShowMore(id) ? (
          <Button
            variant="ghost"
            size="sm"
            className={showMoreClassName}
            onClick={() =>
              setLimits((current) => ({
                ...current,
                [id]: Math.min(50, current[id] + 5),
              }))
            }
          >
            <IconChevronDown
              aria-hidden="true"
              className={cn(
                "col-start-2 size-3.5 justify-self-center",
                drawer && "size-4",
              )}
            />
            <span className={cn("min-w-0 truncate ps-1.5", drawer && "ps-3")}>
              {t("sidebar.showMore")}
            </span>
          </Button>
        ) : limits[id] > 5 ? (
          <Button
            variant="ghost"
            size="sm"
            className={showMoreClassName}
            onClick={() => setLimits((current) => ({ ...current, [id]: 5 }))}
          >
            <IconChevronDown
              aria-hidden="true"
              className={cn(
                "col-start-2 size-3.5 rotate-180 justify-self-center",
                drawer && "size-4",
              )}
            />
            <span className={cn("min-w-0 truncate ps-1.5", drawer && "ps-3")}>
              {t("sidebar.showLess")}
            </span>
          </Button>
        ) : null}
      </>
    );
  }
  if (state.isError) {
    const errorList = (
      <>
        <QueryErrorState compact onRetry={() => void state.refetch()} />
        {renderFiles()}
      </>
    );
    return drawer ? (
      <SidebarDrawerList>{errorList}</SidebarDrawerList>
    ) : (
      errorList
    );
  }
  const drawerTabs = sections.order.filter(
    (id) => id === "files" || sections[id].visible,
  );
  const selectedTab = drawerTabs.includes(drawerTab) ? drawerTab : "files";
  function chooseDrawerTab(tab: ContentSidebarSectionId) {
    setDrawerTab(tab);
    rememberDrawerTab(tab);
  }
  return (
    <>
      <SidebarReorderProvider
        items={sections.order.map((id) => ({
          id,
          label: labels[id],
          parentId: null,
        }))}
        labels={reorderLabels}
        onReorder={(ids) =>
          save({ ...sections, order: ids as ContentSidebarSectionId[] })
        }
      >
        {drawer ? (
          <PersonalSection
            id={selectedTab}
            label={labels[selectedTab]}
            reorderLabels={reorderLabels}
            seeAllHref={seeAllHrefs?.[selectedTab]}
            sections={sections}
            labels={labels}
            onChangeVisible={(sectionId, visible) =>
              change(sectionId, { visible })
            }
            tabs={
              <SidebarSectionTabs
                tabs={drawerTabs}
                selected={selectedTab}
                labels={labels}
                idPrefix={tabIdPrefix}
                onSelect={chooseDrawerTab}
              />
            }
          >
            <div
              key={selectedTab}
              role="tabpanel"
              id={`${tabIdPrefix}-panel`}
              aria-labelledby={`${tabIdPrefix}-tab-${selectedTab}`}
              className="min-w-0"
            >
              {selectedTab === "files"
                ? renderFiles()
                : renderSectionList(selectedTab)}
            </div>
          </PersonalSection>
        ) : (
          renderedSections.map((id) =>
            id === "files" ? (
              <PersonalSection
                key={id}
                id={id}
                label={labels[id]}
                expanded={sections.files.expanded}
                onToggle={() =>
                  change("files", { expanded: !sections.files.expanded })
                }
                reorderLabels={reorderLabels}
                seeAllHref={seeAllHrefs?.[id]}
                sections={sections}
                labels={labels}
                onChangeVisible={(sectionId, visible) =>
                  change(sectionId, { visible })
                }
              >
                {sections.files.expanded ? renderFiles() : null}
              </PersonalSection>
            ) : sections[id].visible ? (
              <PersonalSection
                key={id}
                id={id}
                label={labels[id]}
                expanded={sections[id].expanded}
                onToggle={() => {
                  if (sections[id].expanded) {
                    setLimits((current) => ({ ...current, [id]: 5 }));
                  }
                  change(id, { expanded: !sections[id].expanded });
                }}
                reorderLabels={reorderLabels}
                seeAllHref={seeAllHrefs?.[id]}
                sections={sections}
                labels={labels}
                onChangeVisible={(sectionId, visible) =>
                  change(sectionId, { visible })
                }
              >
                {sections[id].expanded && renderSectionList(id)}
              </PersonalSection>
            ) : null,
          )
        )}
      </SidebarReorderProvider>
    </>
  );
}

function PersonalSection({
  id,
  label,
  expanded,
  onToggle,
  reorderLabels,
  seeAllHref,
  sections,
  labels,
  onChangeVisible,
  tabs,
  children,
}: {
  id: ContentSidebarSectionId;
  label: string;
  tabs?: ReactNode;
  expanded?: boolean;
  onToggle?: () => void;
  reorderLabels: SidebarReorderLabels;
  seeAllHref: string | undefined;
  sections: ContentSidebarSections;
  labels: Record<ContentSidebarSectionId, string>;
  onChangeVisible: (id: "pinned" | "recent", visible: boolean) => void;
  children: ReactNode;
}) {
  const t = useT();
  const drawer = tabs !== undefined;
  const reorder = useSidebarReorderItem(id);
  const pointerDragListener = (
    reorder.listeners as typeof reorder.listeners & {
      onPointerDown?: PointerEventHandler<HTMLButtonElement>;
    }
  )?.onPointerDown;
  const SectionIcon =
    id === "pinned" ? IconPin : id === "recent" ? IconClock : IconFiles;
  return (
    <section
      ref={reorder.setNodeRef}
      style={reorder.style}
      data-sidebar-reorder-item-id={reorder.itemId}
      className={cn(
        "mb-4 min-w-0 px-2",
        drawer && "mb-0 flex min-h-0 flex-1 flex-col px-0",
      )}
    >
      <div
        {...startupAnchor(`sidebar-section-${id}`)}
        className={cn(
          "group/section-header grid h-7 min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1",
          drawer && "mx-2 mb-2 h-auto shrink-0",
        )}
      >
        {tabs}
        {onToggle && !drawer && (
          <button
            type="button"
            aria-label={label}
            aria-expanded={expanded}
            {...reorder.attributes}
            onPointerDown={pointerDragListener}
            onClick={onToggle}
            className={cn(
              "group/toggle grid min-w-0 touch-none select-none grid-cols-[1.75rem_minmax(0,1fr)] items-center rounded text-start text-xs font-medium text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              reorder.isDragging && "cursor-grabbing",
            )}
          >
            <span className="flex size-7 shrink-0 items-center justify-center">
              <span className="relative size-3.5">
                <SectionIcon className="absolute inset-0 size-3.5 transition-opacity group-hover/toggle:opacity-0 group-focus-visible/toggle:opacity-0" />
                <IconChevronRight
                  className={cn(
                    "absolute inset-0 size-3.5 opacity-0 transition-[opacity,transform] group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100 rtl:-scale-x-100",
                    expanded && "rotate-90",
                  )}
                />
              </span>
            </span>
            <span className="min-w-0 flex-1 truncate">{label}</span>
          </button>
        )}
        <div className="flex items-center gap-0.5">
          {/* The section menu stays quiet until the header is hovered or
              focused; devices without hover always show it. */}
          <div
            className={cn(
              "flex has-[[data-state=open]]:opacity-100 group-hover/section-header:opacity-100 group-focus-within/section-header:opacity-100 [@media(hover:hover)]:opacity-0",
              drawer && "[@media(hover:hover)]:opacity-100",
            )}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    drawer ? "size-11 rounded-md [&_svg]:size-5" : "size-7",
                    "text-muted-foreground hover:text-foreground focus-visible:text-foreground",
                  )}
                  aria-label={t("sidebar.customizeSidebar")}
                  disabled={!seeAllHref}
                >
                  <IconDots className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {seeAllHref ? (
                  <DropdownMenuItem asChild>
                    <Link to={seeAllHref}>{t("sidebar.seeAll")}</Link>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    disabled={reorder.siblingIndex === 0}
                    onSelect={reorder.moveUp}
                  >
                    {reorderLabels.moveUp}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={
                      reorder.siblingIndex === reorder.siblings.length - 1
                    }
                    onSelect={reorder.moveDown}
                  >
                    {reorderLabels.moveDown}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {/* Every section menu carries the visibility toggles, so a hidden
                section stays restorable from the sections that remain. */}
                <DropdownMenuGroup>
                  {(["pinned", "recent"] as const).map((sectionId) => (
                    <DropdownMenuCheckboxItem
                      key={sectionId}
                      checked={sections[sectionId].visible}
                      onCheckedChange={(visible) =>
                        onChangeVisible(sectionId, visible)
                      }
                    >
                      {labels[sectionId]}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      {drawer ? (
        <SidebarDrawerList>
          <div className="min-w-0 px-2">{children}</div>
        </SidebarDrawerList>
      ) : (
        children
      )}
    </section>
  );
}
