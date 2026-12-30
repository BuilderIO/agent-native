import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useLabState } from "@agent-native/core/client/labs";
import { CLIPS_RESILIENT_RECORDING } from "@shared/labs";
import { isImageRecording } from "@shared/recording-kind";
import { recordingPolicyFromLab } from "@shared/recording-policy";
import { isDefaultTitle } from "@shared/title-source";
import { isRetryableUploadInterruption } from "@shared/upload-interruption";
import {
  IconDotsVertical,
  IconLock,
  IconWorld,
  IconUsersGroup,
  IconPhoto,
  IconPlayerPlay,
  IconAlertTriangle,
  IconExternalLink,
  IconRefresh,
} from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";

import { ClipsAvatar } from "@/components/clips-avatar";
import { AgentViewCount } from "@/components/player/agent-view-count";
import { ViewedByPopover } from "@/components/sharing/viewed-by-popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { RecordingSummary } from "@/hooks/use-library";
import { attemptOpenDesktopApp } from "@/lib/capture-install-options";
import {
  hasRecordingBackup,
  subscribeToRecordingBackupChanges,
} from "@/lib/recording-backup";
import { getRecordingUploadRecoveryEnabled } from "@/lib/recording-recovery-policy";
import {
  isAtRiskRecordingUpload,
  isStaleRecordingUpload,
} from "@/lib/recording-status";
import { isStorageSetupFailureReason } from "@/lib/storage-failures";
import { cn } from "@/lib/utils";

import { AddToSpaceMenu, type SpaceActions } from "./add-to-space-menu";
import type { BulkMoveTarget } from "./bulk-action-toolbar";
import { FolderMoveItems, type FolderMenuParts } from "./folder-move-items";

const DROPDOWN_FOLDER_PARTS: FolderMenuParts = {
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
};

const CONTEXT_FOLDER_PARTS: FolderMenuParts = {
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
};

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor(totalSeconds / 60) % 60;
  const s = totalSeconds % 60;
  const seconds = s.toString().padStart(2, "0");
  return h > 0
    ? `${h}:${m.toString().padStart(2, "0")}:${seconds}`
    : `${m}:${seconds}`;
}

function PrivacyIcon({
  visibility,
  className,
}: {
  visibility: RecordingSummary["visibility"];
  className?: string;
}) {
  if (visibility === "public")
    return <IconWorld className={cn("h-3.5 w-3.5", className)} />;
  if (visibility === "org")
    return <IconUsersGroup className={cn("h-3.5 w-3.5", className)} />;
  return <IconLock className={cn("h-3.5 w-3.5", className)} />;
}

interface RecordingCardProps {
  recording: RecordingSummary;
  selected?: boolean;
  selectionMode?: boolean;
  onToggleSelect?: (id: string, shiftKey: boolean) => void;
  onShare?: (rec: RecordingSummary) => void;
  onMove?: (rec: RecordingSummary, folderId: string | null) => void;
  moveTargets?: BulkMoveTarget[];
  spaceActions?: SpaceActions;
  isMovePending?: boolean;
  onCreateFolder?: () => void;
  onArchive?: (rec: RecordingSummary) => void;
  onTrash?: (rec: RecordingSummary) => void;
  trashing?: boolean;
  onRetry?: (rec: RecordingSummary) => Promise<void>;
  readOnly?: boolean;
}

export function RecordingCard({
  recording,
  selected,
  selectionMode,
  onToggleSelect,
  onShare,
  onMove,
  moveTargets = [],
  spaceActions,
  isMovePending = false,
  onCreateFolder,
  onArchive,
  onTrash,
  trashing = false,
  onRetry,
  readOnly = false,
}: RecordingCardProps) {
  const t = useT();
  const formatters = useFormatters();
  const recordingLab = useLabState(CLIPS_RESILIENT_RECORDING.key);
  const uploadRetryEnabled =
    recordingLab.isSuccess &&
    recordingLab.source !== null &&
    recordingPolicyFromLab({
      enabled: recordingLab.enabled,
      source: recordingLab.source,
      legacyValues: recordingLab.legacyValues,
    }).recovery;
  const formatDate = (date: Date) => formatters.formatDate(date);
  const formatRelativeTime = (
    value: number,
    unit: Parameters<typeof formatters.formatRelativeTime>[1],
  ) => formatters.formatRelativeTime(value, unit);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasBackup, setHasBackup] = useState<boolean | null>(null);
  const [savedRecovery, setSavedRecovery] = useState<{
    recordingId: string;
    enabled: boolean;
  } | null>(null);
  const [recoveryCheckFailed, setRecoveryCheckFailed] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const pendingTrashRef = useRef(false);
  const pendingShareRef = useRef(false);

  const duration = useMemo(
    () => formatDuration(recording.effectiveDurationMs),
    [recording.effectiveDurationMs],
  );
  const relative = useMemo(() => {
    const date = new Date(recording.createdAt);
    const diff = (date.getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 60) return formatRelativeTime(Math.round(diff), "second");
    if (abs < 3600) return formatRelativeTime(Math.round(diff / 60), "minute");
    if (abs < 86400) return formatRelativeTime(Math.round(diff / 3600), "hour");
    if (abs < 604800)
      return formatRelativeTime(Math.round(diff / 86400), "day");
    return formatDate(date);
  }, [formatDate, formatRelativeTime, recording.createdAt]);
  const waitingForStorage = isStorageSetupFailureReason(
    recording.failureReason,
  );
  const staleUpload = isStaleRecordingUpload(recording);
  const atRiskUpload = isAtRiskRecordingUpload(recording);
  const displayFailed = recording.status === "failed" || staleUpload;
  const hostedFailureReason =
    recording.failureCode === "global_storage_cap"
      ? t("clipsFinalRaw.hostedStorageFull")
      : recording.failureCode === "taken_down"
        ? t("clipsFinalRaw.hostedRecordingTakenDown")
        : null;
  // A screenshot has nothing to play and no length to show, so the card drops
  // the play overlay and the duration badge rather than claiming "0:00".
  const isImage = isImageRecording(recording);
  const showPlaybackChrome = !displayFailed && !waitingForStorage && !isImage;
  const failureReason = staleUpload
    ? (recording.failureReason ??
      t("recordingPage.processingStuck", { status: recording.status }))
    : (hostedFailureReason ??
      recording.failureReason ??
      t("clipsFinalRaw.removeFailedClip"));
  const nativeUploadPaused =
    recording.status === "failed" &&
    /native recording|native fullscreen|screencapture|avconvert/i.test(
      recording.failureReason ?? "",
    );
  const retryableStatus =
    (recording.status === "failed" &&
      isRetryableUploadInterruption(recording.failureReason)) ||
    (recording.status === "uploading" && staleUpload);
  const retryableUpload =
    Boolean(onRetry) && retryableStatus && !nativeUploadPaused;
  const canRetry =
    retryableUpload &&
    savedRecovery?.recordingId === recording.id &&
    savedRecovery.enabled;

  useEffect(() => {
    if (!retryableUpload) {
      setHasBackup(false);
      return;
    }
    setHasBackup(null);
    let cancelled = false;
    const checkForBackup = () => {
      void hasRecordingBackup(recording.id).then((found) => {
        if (!cancelled) setHasBackup(found);
      });
    };
    const unsubscribe = subscribeToRecordingBackupChanges(
      recording.id,
      checkForBackup,
    );
    checkForBackup();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [retryableUpload, recording.id]);

  useEffect(() => {
    setSavedRecovery(null);
    setRecoveryCheckFailed(false);
    if (!retryableUpload || hasBackup !== true) return;
    let cancelled = false;
    void getRecordingUploadRecoveryEnabled(recording.id)
      .then((enabled) => {
        if (cancelled) return;
        setSavedRecovery({ recordingId: recording.id, enabled });
        setRecoveryCheckFailed(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSavedRecovery(null);
        setRecoveryCheckFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [
    uploadRetryEnabled,
    recordingLab.source,
    retryableUpload,
    hasBackup,
    recording.id,
  ]);

  const handleRetry = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!onRetry || isRetrying) return;
      setIsRetrying(true);
      try {
        await onRetry(recording);
      } finally {
        setIsRetrying(false);
      }
    },
    [isRetrying, onRetry, recording],
  );
  const canMove = Boolean(onMove && moveTargets.length > 0);
  const canSelect = Boolean(onToggleSelect) && !readOnly;
  const showActions = Boolean(
    onShare || onMove || spaceActions || onArchive || onTrash,
  );
  // In Trash, onArchive restores the clip and onTrash deletes it forever.
  const archiveLabel = recording.trashedAt
    ? t("trashRoute.restore")
    : recording.archivedAt
      ? t("clipsFinalRaw.unarchive")
      : t("libraryGrid.archiveAction");
  const trashLabel = recording.trashedAt
    ? t("trashRoute.deleteForever")
    : t("libraryGrid.moveToTrashAction");
  const hasDefaultTitle = isDefaultTitle(recording.title);
  const displayTitle = hasDefaultTitle
    ? t("editableTitle.untitled")
    : recording.title;
  const displayOwnerName = recording.ownerName?.trim() || recording.ownerEmail;
  const visibilityLabel = t(`shareUi.visibility.${recording.visibility}.label`);

  const displayThumbnail = recording.thumbnailUrl;

  useEffect(() => {
    setThumbnailFailed(false);
  }, [recording.thumbnailUrl]);

  const ownerInitials = useMemo(() => {
    const words = displayOwnerName.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`.toUpperCase();
    }
    return (words[0] || "?").slice(0, 2).toUpperCase();
  }, [displayOwnerName]);

  const recordingPath = `/r/${recording.id}`;

  const handleLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (
        !onToggleSelect ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (!selectionMode && !event.shiftKey)
      ) {
        return;
      }

      event.preventDefault();
      onToggleSelect(recording.id, event.shiftKey);
    },
    [onToggleSelect, recording.id, selectionMode],
  );

  const handleCheckbox = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onToggleSelect?.(recording.id, e.shiftKey);
    },
    [onToggleSelect, recording.id],
  );

  const handleRemoveFailed = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onTrash?.(recording);
    },
    [onTrash, recording],
  );

  const handleOpenDesktopApp = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    attemptOpenDesktopApp();
  }, []);

  const requestTrash = useCallback(() => {
    pendingTrashRef.current = true;
    setMenuOpen(false);
  }, []);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          role="article"
          aria-busy={trashing || undefined}
          className={cn(
            "group relative flex flex-col rounded-lg border bg-card overflow-hidden cursor-pointer",
            trashing && "pointer-events-none opacity-60",
            "border-border/80 hover:border-primary/40",
            "shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-md",
            selected && "border-primary ring-2 ring-primary/30",
          )}
        >
          <Link
            to={recordingPath}
            aria-label={displayTitle}
            onClick={handleLinkClick}
            className="absolute inset-0 z-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          />

          {/* Thumbnail */}
          <div className="relative z-10 aspect-video overflow-hidden bg-muted pointer-events-none">
            {displayThumbnail && !thumbnailFailed ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <img
                src={displayThumbnail}
                className="h-full w-full object-cover"
                draggable={false}
                onError={() => setThumbnailFailed(true)}
                loading="lazy"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                {isImage ? (
                  <IconPhoto className="h-10 w-10 text-primary/40" />
                ) : showPlaybackChrome ? (
                  <IconPlayerPlay className="h-10 w-10 text-primary/40" />
                ) : null}
              </div>
            )}

            {trashing && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/50">
                <Spinner className="size-6" />
              </div>
            )}

            {/* Play overlay on hover */}
            {showPlaybackChrome && (
              <div
                className={cn(
                  "absolute inset-0 flex items-center justify-center bg-foreground/0 group-hover:bg-foreground/15",
                  "opacity-0 group-hover:opacity-100",
                )}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-background/95 text-primary shadow-lg">
                  <IconPlayerPlay className="h-5 w-5 fill-current" />
                </div>
              </div>
            )}

            {/* Duration badge */}
            {showPlaybackChrome && (
              <div className="absolute bottom-2 end-2 rounded bg-foreground/80 px-1.5 py-0.5 text-[11px] font-medium text-background tabular-nums">
                {duration}
              </div>
            )}

            {/* Selection checkbox */}
            {canSelect && (
              <Checkbox
                checked={selected}
                onClick={handleCheckbox}
                className={cn(
                  "pointer-events-auto absolute start-2 top-2 z-20 size-5 rounded border-ring bg-background text-foreground opacity-100 shadow-sm ring-1 ring-ring transition-[background-color,border-color,opacity] hover:bg-foreground/45",
                  selectionMode || selected
                    ? "opacity-100 sm:opacity-100"
                    : "sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                  selected &&
                    "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              />
            )}

            {/* Status pill for non-ready recordings */}
            {recording.status !== "ready" &&
              !displayFailed &&
              !waitingForStorage && (
                <div className="absolute top-2 end-2 rounded-full bg-foreground/80 px-2 py-0.5 text-[10px] font-medium text-background uppercase tracking-wide">
                  {atRiskUpload
                    ? t("clipsFinalRaw.statusStalled")
                    : recording.status}
                </div>
              )}

            {!displayFailed && !waitingForStorage && atRiskUpload && (
              <div className="absolute inset-x-2 bottom-2 rounded-md border border-amber-500/30 bg-background/95 p-2 text-start shadow-sm">
                <div className="flex items-start gap-2">
                  <IconAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium text-foreground">
                      {t("clipsFinalRaw.uploadAtRisk")}
                    </div>
                    <div className="line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                      {t("clipsFinalRaw.uploadAtRiskDetail")}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(displayFailed || waitingForStorage) && (
              <div
                className={cn(
                  "absolute inset-x-2 bottom-2 rounded-md border bg-background/95 p-2.5 text-start shadow-sm",
                  waitingForStorage
                    ? "border-primary/30"
                    : "border-destructive/30",
                )}
              >
                <div className="flex items-center gap-2">
                  <IconAlertTriangle
                    className={cn(
                      "mt-0.5 h-3.5 w-3.5 shrink-0",
                      waitingForStorage ? "text-primary" : "text-destructive",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium text-foreground">
                      {waitingForStorage
                        ? t("clipsFinalRaw.waitingForStorage")
                        : nativeUploadPaused
                          ? t("clipsFinalRaw.savedLocally")
                          : t("clipsFinalRaw.uploadFailed")}
                    </div>
                    <div className="truncate text-[10px] leading-snug text-muted-foreground">
                      {waitingForStorage
                        ? t("clipsFinalRaw.connectStorageToFinish")
                        : nativeUploadPaused
                          ? t("clipsFinalRaw.retryFromClipsMenu")
                          : failureReason}
                    </div>
                    {nativeUploadPaused ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleOpenDesktopApp}
                        className="pointer-events-auto mt-1.5 h-7 shrink-0 gap-1 px-2 text-[10px] font-medium"
                      >
                        <IconExternalLink className="h-3 w-3" />
                        {t("captureInstall.openDesktopApp")}
                      </Button>
                    ) : canRetry && hasBackup ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRetry}
                        disabled={isRetrying}
                        className="pointer-events-auto mt-1.5 h-7 shrink-0 gap-1 px-2 text-[10px] font-medium"
                      >
                        <IconRefresh
                          className={cn(
                            "h-3 w-3",
                            isRetrying && "animate-spin",
                          )}
                        />
                        {isRetrying
                          ? t("clipsFinalRaw.retrying")
                          : t("clipsFinalRaw.retry")}
                      </Button>
                    ) : recoveryCheckFailed && hasBackup ? (
                      <div
                        role="alert"
                        className="mt-1.5 text-[10px] leading-snug text-muted-foreground"
                      >
                        {t("clipsFinalRaw.retryCheckFailed")}
                      </div>
                    ) : retryableUpload && hasBackup === false ? (
                      <div className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
                        {t("clipsFinalRaw.retryUnavailableHere")}
                      </div>
                    ) : null}
                  </div>
                  {!waitingForStorage && onTrash && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRemoveFailed}
                      className="pointer-events-auto h-7 shrink-0 px-2 text-[10px] font-medium"
                    >
                      {t("clipsFinalRaw.remove")}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Body */}
          <div className="relative z-10 flex flex-1 flex-col gap-2 p-4 pointer-events-none">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                {hasDefaultTitle ? (
                  <Skeleton
                    aria-label={t("editableTitle.generatingTitle")}
                    className="h-3.5 w-3/4"
                  />
                ) : (
                  <div className="min-w-0 truncate select-none text-sm font-medium text-foreground">
                    {displayTitle}
                  </div>
                )}
              </div>

              {showActions && (
                <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                  <DropdownMenuTrigger
                    asChild
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="pointer-events-auto order-last h-8 w-8 shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label={t("clipsFinalRaw.recordingMenu")}
                    >
                      <IconDotsVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    onClick={(e) => e.stopPropagation()}
                    onCloseAutoFocus={(event) => {
                      if (pendingShareRef.current) {
                        event.preventDefault();
                        pendingShareRef.current = false;
                        setTimeout(() => onShare?.(recording), 0);
                        return;
                      }
                      if (!pendingTrashRef.current) return;
                      event.preventDefault();
                      pendingTrashRef.current = false;
                      setTimeout(() => onTrash?.(recording), 0);
                    }}
                  >
                    {onShare && (
                      <DropdownMenuItem
                        onSelect={(event) => {
                          event.preventDefault();
                          pendingShareRef.current = true;
                          setMenuOpen(false);
                        }}
                      >
                        {t("recordingPage.share")}
                      </DropdownMenuItem>
                    )}
                    {spaceActions && (
                      <AddToSpaceMenu
                        actions={spaceActions}
                        recordings={[recording]}
                        parts={DROPDOWN_FOLDER_PARTS}
                      />
                    )}
                    {canMove ? (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          {t("clipsFinalRaw.moveToFolder")}
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="w-64">
                          <DropdownMenuItem
                            disabled={isMovePending}
                            onSelect={() => {
                              setTimeout(() => onCreateFolder?.(), 0);
                            }}
                          >
                            {t("navigation.newFolder")}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <FolderMoveItems
                            parts={DROPDOWN_FOLDER_PARTS}
                            targets={moveTargets}
                            disabled={isMovePending}
                            onMove={(folderId) => onMove?.(recording, folderId)}
                          />
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    ) : null}
                    {(onArchive || onTrash) && <DropdownMenuSeparator />}
                    {onArchive && (
                      <DropdownMenuItem onSelect={() => onArchive(recording)}>
                        {archiveLabel}
                      </DropdownMenuItem>
                    )}
                    {onTrash && (
                      <DropdownMenuItem
                        onSelect={(event) => {
                          event.preventDefault();
                          requestTrash();
                        }}
                        className="text-destructive focus:text-destructive"
                      >
                        {trashLabel}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <div className="flex min-w-0 items-center gap-1.5">
                <ClipsAvatar
                  email={recording.ownerEmail}
                  alt={displayOwnerName}
                  fallback={ownerInitials}
                  className="h-4 w-4 shrink-0"
                  fallbackClassName="bg-primary/15 text-[8px] text-primary"
                />
                <span className="min-w-0 truncate">{displayOwnerName}</span>
              </div>

              <div className="flex items-center justify-self-end gap-x-2 whitespace-nowrap">
                {recording.viewCount > 0 && !readOnly ? (
                  <ViewedByPopover
                    recordingId={recording.id}
                    className="pointer-events-auto underline-offset-2 hover:text-foreground hover:underline"
                  >
                    {t("clipsFinalRaw.viewsCount", {
                      count: recording.viewCount,
                    })}
                  </ViewedByPopover>
                ) : (
                  <span>
                    {t("clipsFinalRaw.viewsCount", {
                      count: recording.viewCount,
                    })}
                  </span>
                )}
                {recording.agentViewCount > 0 ? (
                  <AgentViewCount
                    count={recording.agentViewCount}
                    label={t("recordingInsights.agentViewsCount", {
                      count: recording.agentViewCount,
                    })}
                  />
                ) : null}
              </div>

              <time
                dateTime={recording.createdAt}
                className="whitespace-nowrap"
              >
                {relative}
              </time>

              <div className="flex items-center justify-self-end gap-1.5 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <PrivacyIcon
                    visibility={recording.visibility}
                    className="shrink-0"
                  />
                  <span>{visibilityLabel}</span>
                </span>
              </div>
            </div>

            {recording.contentPageUrl ? (
              <a
                href={recording.contentPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pointer-events-auto relative z-10 inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                <IconExternalLink className="h-3.5 w-3.5" />
                {t("clipsFinalRaw.openContentPage")}
              </a>
            ) : null}

            {recording.tags.length > 0 && (
              <div className="flex items-center gap-1 truncate">
                {recording.tags.slice(0, 2).map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-primary/10 text-primary text-[10px] px-1.5 py-0.5"
                  >
                    {t}
                  </span>
                ))}
                {recording.tags.length > 2 && (
                  <span className="text-[10px] text-muted-foreground">
                    +{recording.tags.length - 2}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent
        onCloseAutoFocus={(event) => {
          if (!pendingShareRef.current) return;
          event.preventDefault();
          pendingShareRef.current = false;
          setTimeout(() => onShare?.(recording), 0);
        }}
      >
        <ContextMenuItem asChild>
          <Link to={recordingPath}>{t("clipsFinalRaw.view")}</Link>
        </ContextMenuItem>
        {recording.contentPageUrl ? (
          <ContextMenuItem asChild>
            <a
              href={recording.contentPageUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("clipsFinalRaw.openContentPage")}
            </a>
          </ContextMenuItem>
        ) : null}
        {onShare && (
          <ContextMenuItem
            onSelect={() => {
              pendingShareRef.current = true;
            }}
          >
            {t("recordingPage.share")}
          </ContextMenuItem>
        )}
        {spaceActions && (
          <AddToSpaceMenu
            actions={spaceActions}
            recordings={[recording]}
            parts={CONTEXT_FOLDER_PARTS}
          />
        )}
        {canMove ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              {t("clipsFinalRaw.moveToFolder")}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-64">
              <ContextMenuItem
                disabled={isMovePending}
                onSelect={() => {
                  setTimeout(() => onCreateFolder?.(), 0);
                }}
              >
                {t("navigation.newFolder")}
              </ContextMenuItem>
              <ContextMenuSeparator />
              <FolderMoveItems
                parts={CONTEXT_FOLDER_PARTS}
                targets={moveTargets}
                disabled={isMovePending}
                onMove={(folderId) => onMove?.(recording, folderId)}
              />
            </ContextMenuSubContent>
          </ContextMenuSub>
        ) : null}
        {(onArchive || onTrash) && <ContextMenuSeparator />}
        {onArchive && (
          <ContextMenuItem onSelect={() => onArchive(recording)}>
            {archiveLabel}
          </ContextMenuItem>
        )}
        {onTrash && (
          <ContextMenuItem
            onSelect={() => {
              setTimeout(() => onTrash(recording), 0);
            }}
            className="text-destructive focus:text-destructive"
          >
            {trashLabel}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
