import { useT } from "@agent-native/core/client/i18n";
import {
  IconArchive,
  IconEye,
  IconFolder,
  IconLock,
  IconTrash,
  IconUsersGroup,
  IconWorld,
  IconX,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RecordingSummary } from "@/hooks/use-library";

import { AddToSpaceMenu, type SpaceActions } from "./add-to-space-menu";
import { FolderMoveItems } from "./folder-move-items";

const menuParts = {
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
};

export interface BulkMoveTarget {
  id: string | null;
  name: string;
  depth?: number;
  disabled?: boolean;
}

export type BulkVisibility = "private" | "org" | "public";
const BULK_VISIBILITIES: { value: BulkVisibility; Icon: typeof IconLock }[] = [
  { value: "private", Icon: IconLock },
  { value: "org", Icon: IconUsersGroup },
  { value: "public", Icon: IconWorld },
];

interface BulkActionToolbarProps {
  count: number;
  allSelected?: boolean;
  onSelectAll?: () => void;
  onArchive?: () => void;
  archiveAction?: "archive" | "unarchive";
  onMove?: (folderId: string | null) => void;
  onSetVisibility?: (visibility: BulkVisibility) => void;
  onTrash?: () => void;
  onClear?: () => void;
  moveTargets?: BulkMoveTarget[];
  spaceActions?: SpaceActions;
  selectedRecordings?: RecordingSummary[];
  isPending?: boolean;
  onCreateFolder?: () => void;
}

export function BulkActionToolbar({
  count,
  allSelected = false,
  onSelectAll,
  onArchive,
  archiveAction = "archive",
  onMove,
  onSetVisibility,
  onTrash,
  onClear,
  moveTargets = [],
  spaceActions,
  selectedRecordings = [],
  isPending = false,
  onCreateFolder,
}: BulkActionToolbarProps) {
  const t = useT();
  if (count === 0) return null;
  const canMove = Boolean(onMove && moveTargets.length > 0);

  return (
    <div
      aria-live="polite"
      className="flex w-fit max-w-full items-center gap-0.5 rounded-lg bg-foreground/95 px-2 py-1.5 text-background shadow-2xl ring-1 ring-background/15 backdrop-blur-md dark:bg-background/95 dark:text-foreground dark:ring-foreground/15"
    >
      <span className="whitespace-nowrap px-2 text-xs font-semibold tabular-nums">
        {t("clipsFinalRaw.selectedCount", { count })}
      </span>
      {onSelectAll && (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 px-2.5 text-background hover:bg-background/15 hover:text-background dark:text-foreground dark:hover:bg-foreground/10 dark:hover:text-foreground"
          onClick={onSelectAll}
          disabled={isPending}
        >
          {allSelected
            ? t("clipsFinalRaw.deselectAll")
            : t("clipsFinalRaw.selectAll")}
        </Button>
      )}
      <div className="mx-1 h-5 w-px bg-background/20 dark:bg-foreground/20" />
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 px-2.5 text-background hover:bg-background/15 hover:text-background dark:text-foreground dark:hover:bg-foreground/10 dark:hover:text-foreground"
        onClick={onArchive}
        disabled={isPending}
      >
        <IconArchive className="h-3.5 w-3.5" />{" "}
        {t(
          archiveAction === "unarchive"
            ? "clipsFinalRaw.unarchive"
            : "libraryGrid.archiveAction",
        )}
      </Button>
      {canMove && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2.5 text-background hover:bg-background/15 hover:text-background dark:text-foreground dark:hover:bg-foreground/10 dark:hover:text-foreground"
              disabled={isPending}
            >
              <IconFolder className="h-3.5 w-3.5" /> {t("clipsFinalRaw.move")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" side="top" className="w-64">
            <DropdownMenuLabel>
              {t("clipsFinalRaw.moveSelected", { count })}
            </DropdownMenuLabel>
            {spaceActions && selectedRecordings.length > 0 && (
              <>
                <AddToSpaceMenu
                  actions={spaceActions}
                  recordings={selectedRecordings}
                  parts={menuParts}
                />
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              disabled={isPending}
              onSelect={() => {
                setTimeout(() => onCreateFolder?.(), 0);
              }}
            >
              {t("navigation.newFolder")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <FolderMoveItems
              parts={menuParts}
              targets={moveTargets}
              disabled={isPending}
              onMove={(folderId) => onMove?.(folderId)}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {onSetVisibility && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2.5 text-background hover:bg-background/15 hover:text-background dark:text-foreground dark:hover:bg-foreground/10 dark:hover:text-foreground"
              disabled={isPending}
            >
              <IconEye className="h-3.5 w-3.5" />{" "}
              {t("clipsSettings.visibility")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" side="top" className="w-72">
            <DropdownMenuLabel>
              {t("libraryGrid.setVisibilitySelected", { count })}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {BULK_VISIBILITIES.map(({ value, Icon }) => (
              <DropdownMenuItem
                key={value}
                disabled={isPending}
                className="items-start gap-2.5"
                onSelect={() => {
                  setTimeout(() => onSetVisibility(value), 0);
                }}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex min-w-0 flex-col">
                  <span>{t(`shareUi.visibility.${value}.label`)}</span>
                  <span className="text-xs text-muted-foreground">
                    {t(`shareUi.visibility.${value}.description`)}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onTrash}
        disabled={isPending}
      >
        <IconTrash className="h-3.5 w-3.5" />{" "}
        {t("libraryGrid.moveToTrashAction")}
      </Button>
      <div className="mx-1 h-5 w-px bg-background/20 dark:bg-foreground/20" />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onClear}
        className="text-background/70 hover:bg-background/15 hover:text-background dark:text-foreground/70 dark:hover:bg-foreground/10 dark:hover:text-foreground"
        aria-label={t("clipsFinalRaw.clearSelection")}
      >
        <IconX className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
