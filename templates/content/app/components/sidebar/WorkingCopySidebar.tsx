import { useT } from "@agent-native/core/client/i18n";
import { SESSION_REPLAY_BLOCK_PROPS } from "@agent-native/core/client/session-replay-privacy";
import {
  IconChevronDown,
  IconChevronRight,
  IconFolder,
  IconFolderOpen,
  IconGitBranch,
} from "@tabler/icons-react";
import { useState, type MouseEvent } from "react";
import { useLocation } from "react-router";

import { useCommentTimestamp } from "@/components/editor/CommentRow";
import {
  SidebarDepthGuides,
  databaseSidebarRowIndent,
} from "@/components/editor/database/sidebar";
import { workingCopyIconValue } from "@/components/icons/ContentIcon";
import { QueryErrorState } from "@/components/QueryErrorState";
import {
  SidebarNavigationRow,
  SidebarRowIcon,
  SidebarRowsSkeleton,
  sidebarRowClassName,
} from "@/components/sidebar/SidebarNavigationRow";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useContentSpaces } from "@/hooks/use-content-spaces";
import type { DesktopContentFilesFolder } from "@/lib/desktop-content-files";
import { liveLocalFolderDatabaseId } from "@/lib/local-folder-live-sync";
import { cn } from "@/lib/utils";
import {
  WORKING_COPY_ROUTE,
  isWorkingCopyRoute,
  openWorkingCopyPage,
  reloadWorkingCopyFiles,
  useWorkingCopies,
  useWorkingCopyFiles,
  workingCopyOpenRequestUrl,
  workingCopyTree,
  type WorkingCopyTreeNode,
} from "@/lib/working-copies";

export function useWorkingCopyReturnPath(mainFolderId: string | null) {
  const { folders } = useWorkingCopies();
  const spaces = useContentSpaces().data?.spaces;
  const main = mainFolderId
    ? folders.find(
        (candidate) =>
          candidate.id === mainFolderId && candidate.kind !== "temporary",
      )
    : undefined;
  const databaseId = main ? liveLocalFolderDatabaseId(main) : undefined;
  const space = databaseId
    ? spaces?.find((space) => space.filesDatabaseId === databaseId)
    : undefined;
  return space ? `/home?spaceId=${encodeURIComponent(space.id)}` : "/home";
}

export function useWorkingCopyMainFolderPath(
  folder: DesktopContentFilesFolder | undefined,
) {
  const { folders } = useWorkingCopies();
  const repositoryId = folder?.repository?.localId;
  const main = repositoryId
    ? folders.find(
        (candidate) =>
          candidate.kind !== "temporary" &&
          candidate.repository?.localId === repositoryId,
      )
    : undefined;
  return useWorkingCopyReturnPath(main?.id ?? null);
}

function isPlainClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function opensNewTab(event: MouseEvent) {
  return (
    event.button === 0 && (event.metaKey || event.ctrlKey || event.shiftKey)
  );
}

function openWorkingCopyPageInNewTab(folderId: string, path: string) {
  window.open(workingCopyOpenRequestUrl(folderId, path), "_blank", "noopener");
}

function WorkingCopyRevision({
  folder,
  added,
}: {
  folder: DesktopContentFilesFolder;
  added?: string | undefined;
}) {
  const revision =
    folder.repository?.branch ?? folder.repository?.commit?.slice(0, 8);
  if (!revision && !added) return null;
  return (
    <span className="flex min-w-0 items-center gap-1 text-[10px] text-muted-foreground">
      {revision ? (
        <>
          <IconGitBranch
            size={11}
            className="shrink-0"
            aria-hidden="true"
            data-working-copy-git-icon
          />
          <span className="truncate font-mono">{revision}</span>
        </>
      ) : null}
      {revision && added ? <span aria-hidden="true">·</span> : null}
      {added ? <span className="shrink-0">{added}</span> : null}
    </span>
  );
}

export function WorkingCopySwitcher({
  main,
  workingCopies,
  selected,
  onSelect,
}: {
  main: DesktopContentFilesFolder;
  workingCopies: readonly DesktopContentFilesFolder[];
  selected: DesktopContentFilesFolder | undefined;
  onSelect: (folder: DesktopContentFilesFolder | null) => void;
}) {
  const t = useT();
  const timestamp = useCommentTimestamp();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mb-1 flex min-h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start text-xs hover:bg-accent/40"
          data-working-copy-switcher
          {...SESSION_REPLAY_BLOCK_PROPS}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">
              {selected ? selected.name : t("localFiles.mainFolder")}
            </span>
            <WorkingCopyRevision folder={selected ?? main} />
          </span>
          <IconChevronDown size={13} className="shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-64"
        {...SESSION_REPLAY_BLOCK_PROPS}
      >
        <DropdownMenuItem onSelect={() => onSelect(null)}>
          {t("localFiles.mainFolder")}
        </DropdownMenuItem>
        <DropdownMenuLabel>
          {t("localFiles.localWorkingCopies")}
        </DropdownMenuLabel>
        {workingCopies.map((folder) => {
          const added = folder.createdAt ? timestamp(folder.createdAt) : null;
          return (
            <DropdownMenuItem
              key={folder.id}
              onSelect={() => onSelect(folder)}
              title={added?.title}
              data-working-copy-option={folder.id}
            >
              <span className="min-w-0">
                <span className="block truncate">{folder.name}</span>
                <WorkingCopyRevision
                  folder={folder}
                  added={
                    added?.label
                      ? t("localFiles.workingCopyAdded", { time: added.label })
                      : undefined
                  }
                />
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ancestorPaths(path: string | null) {
  const parts = path?.split("/").slice(0, -1) ?? [];
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

export function WorkingCopyFilesTree({
  folderId,
  activePath,
  navigationLabel,
}: {
  folderId: string;
  activePath: string | null;
  navigationLabel: string;
}) {
  const t = useT();
  const location = useLocation();
  const onWorkingCopyRoute = isWorkingCopyRoute(location.pathname);
  const files = useWorkingCopyFiles(folderId);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(ancestorPaths(activePath)),
  );

  if (!files || files.status === "loading") {
    return <SidebarRowsSkeleton rows={4} />;
  }
  if (files.status === "error") {
    return (
      <QueryErrorState
        compact
        onRetry={() => reloadWorkingCopyFiles(folderId)}
      />
    );
  }

  const toggle = (path: string, open: boolean) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (open) next.add(path);
      else next.delete(path);
      return next;
    });

  const renderNode = (node: WorkingCopyTreeNode, depth: number) => {
    if (node.kind === "page") {
      const { page } = node;
      return (
        <div key={page.path} className="group relative min-w-0">
          <SidebarDepthGuides depth={depth} />
          <SidebarNavigationRow
            to={WORKING_COPY_ROUTE}
            replace={onWorkingCopyRoute}
            onClick={(event) => {
              if (isPlainClick(event)) {
                openWorkingCopyPage(folderId, page.path);
              } else if (opensNewTab(event)) {
                event.preventDefault();
                openWorkingCopyPageInNewTab(folderId, page.path);
              }
            }}
            onAuxClick={(event) => {
              if (event.button !== 1) return;
              event.preventDefault();
              openWorkingCopyPageInNewTab(folderId, page.path);
            }}
            icon={workingCopyIconValue(page.icon)}
            active={page.path === activePath}
            title={page.title}
            className={cn(
              page.path !== activePath && "group-hover:bg-sidebar-accent/60",
            )}
            style={{
              paddingInlineStart: `${databaseSidebarRowIndent(depth, false)}px`,
            }}
            onPointerUp={(event) => event.currentTarget.blur()}
          >
            <span className="min-w-0 flex-1 truncate">{page.title}</span>
          </SidebarNavigationRow>
        </div>
      );
    }
    const open = expanded.has(node.path);
    return (
      <div key={node.path} className="grid min-w-0 gap-0.5">
        <div className="group relative min-w-0">
          <SidebarDepthGuides depth={depth} />
          <button
            type="button"
            className={cn(sidebarRowClassName(), "w-full text-start")}
            style={{
              paddingInlineStart: `${databaseSidebarRowIndent(depth, true)}px`,
            }}
            title={node.name}
            aria-label={
              open
                ? t("sidebar.collapseItem", { title: node.name })
                : t("sidebar.expandItem", { title: node.name })
            }
            aria-expanded={open}
            onClick={() => toggle(node.path, !open)}
            onPointerUp={(event) => event.currentTarget.blur()}
          >
            <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">
              <IconChevronRight
                className={cn(
                  "size-3.5 transition-transform rtl:-scale-x-100",
                  open && "rotate-90",
                )}
              />
            </span>
            <SidebarRowIcon
              icon={
                open ? (
                  <IconFolderOpen className="size-4 text-muted-foreground" />
                ) : (
                  <IconFolder className="size-4 text-muted-foreground" />
                )
              }
            />
            <span className="min-w-0 flex-1 truncate">{node.name}</span>
          </button>
        </div>
        {open ? (
          <div className="grid gap-0.5">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <nav
      aria-label={navigationLabel}
      className="grid min-w-0 gap-0.5 overflow-x-hidden py-1 ps-1"
      data-working-copy-files={folderId}
      {...SESSION_REPLAY_BLOCK_PROPS}
    >
      {workingCopyTree(files.pages).map((node) => renderNode(node, 0))}
    </nav>
  );
}
