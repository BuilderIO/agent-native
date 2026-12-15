import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Drawer,
  DrawerDescription,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from "@agent-native/toolkit/ui/base-ui/drawer";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import { ScrollArea } from "@agent-native/toolkit/ui/base-ui/scroll-area";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  ArrowLeftIcon,
  CounterClockwiseClockIcon,
  ExclamationTriangleIcon,
  ResetIcon,
} from "@radix-ui/react-icons";
import { isBoardFile } from "@shared/board-file";
import { useState } from "react";

import { DesignThumbnail } from "@/components/design/DesignThumbnail";
import {
  useDesignVersion,
  useDesignVersions,
  useRestoreDesignVersion,
  type DesignVersionListEntry,
} from "@/hooks/use-design-versions";
import { flushDesignEditorSaves } from "@/lib/design-chat-history";

interface HistoryPanelProps {
  designId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canRestore?: boolean;
  onRestored?: () => void;
}

type Translate = ReturnType<typeof useT>;
type Formatters = ReturnType<typeof useFormatters>;

function formatRelativeTime(
  dateStr: string | null,
  t: Translate,
  formatters: Formatters,
): string {
  if (!dateStr) return t("historyPanel.unknownTime");
  const then = new Date(dateStr).getTime();
  if (!Number.isFinite(then)) return t("historyPanel.unknownTime");
  const diffMs = Date.now() - then;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);
  const options: Intl.RelativeTimeFormatOptions = { numeric: "auto" };
  if (diffMin < 1) return formatters.formatRelativeTime(0, "second", options);
  if (diffMin < 60)
    return formatters.formatRelativeTime(-diffMin, "minute", options);
  if (diffHr < 24)
    return formatters.formatRelativeTime(-diffHr, "hour", options);
  if (diffDay < 7)
    return formatters.formatRelativeTime(-diffDay, "day", options);
  return formatters.formatDate(dateStr);
}

function versionTitle(
  version: Pick<DesignVersionListEntry, "label" | "source">,
  t: Translate,
): string {
  if (version.label?.trim()) return version.label.trim();
  if (version.source === "chat") return t("historyPanel.afterChatEdit");
  return t("historyPanel.savedVersion");
}

function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="col-span-full flex flex-col items-center gap-3 p-6 text-center">
      <ExclamationTriangleIcon className="text-fg-subtle" />
      <p className="type-label">{message}</p>
      <Button variant="outline" onClick={onRetry} color="gray">
        {t("designEditor.tryAgain")}
      </Button>
    </div>
  );
}

export function HistoryPanel({
  designId,
  open,
  onOpenChange,
  canRestore = true,
  onRestored,
}: HistoryPanelProps) {
  const t = useT();
  const formatters = useFormatters();
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null,
  );
  const versionsQuery = useDesignVersions(open ? designId : null);
  const versionQuery = useDesignVersion(
    open ? designId : null,
    selectedVersionId,
  );
  const restoreVersion = useRestoreDesignVersion();

  const versions = versionsQuery.data?.versions ?? [];
  const selectedVersion =
    versionQuery.data?.id === selectedVersionId ? versionQuery.data : undefined;
  const versionDetailFailed =
    !!selectedVersionId && versionQuery.isError && !versionQuery.isFetching;
  const versionDetailPending =
    !!selectedVersionId &&
    !versionDetailFailed &&
    (versionQuery.isLoading ||
      versionQuery.isFetching ||
      selectedVersion?.id !== selectedVersionId);
  const previewFiles =
    selectedVersion?.files.filter(
      (file) =>
        !isBoardFile(file.filename) &&
        (file.fileType === "html" ||
          file.filename.endsWith(".html") ||
          file.filename.endsWith(".htm")),
    ) ?? [];

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) setSelectedVersionId(null);
    onOpenChange(nextOpen);
  };

  const handleRestore = async () => {
    if (
      !selectedVersionId ||
      versionDetailPending ||
      !selectedVersion ||
      restoreVersion.isPending
    )
      return;
    try {
      await flushDesignEditorSaves();
      await restoreVersion.mutateAsync({
        designId,
        versionId: selectedVersionId,
      });
      toast.add({
        type: "success",
        title: t("historyPanel.versionRestored"),
      });
      onRestored?.();
      handleClose(false);
    } catch (error) {
      const fallbackDescription = t("historyPanel.tryAgain");
      toast.add({
        type: "error",
        title: t("historyPanel.restoreFailed"),
        description:
          error instanceof Error ? error.message : fallbackDescription,
      });
    }
  };

  return (
    <Drawer side="right" open={open} onOpenChange={handleClose}>
      <DrawerPopup>
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            {selectedVersionId ? (
              <Button
                type="button"
                variant="ghost"
                color="gray"
                onClick={() => setSelectedVersionId(null)}
              >
                <ArrowLeftIcon />
                <span>{"History" /* i18n-ignore */}</span>
              </Button>
            ) : (
              <>
                <CounterClockwiseClockIcon className="text-fg-brand" />
                <span>{"History" /* i18n-ignore */}</span>
              </>
            )}
          </DrawerTitle>
          <DrawerDescription className="sr-only">
            {"Browse and restore saved design versions" /* i18n-ignore */}
          </DrawerDescription>
        </DrawerHeader>

        <Separator />

        {selectedVersionId ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div
              className="border-b border-line-subtle p-4"
              hidden={versionDetailFailed}
            >
              {versionDetailPending ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="w-2/3" />
                  <Skeleton className="w-1/3" />
                </div>
              ) : (
                <>
                  <p className="type-label truncate">
                    {
                      selectedVersion
                        ? versionTitle(selectedVersion, t)
                        : "Snapshot unavailable" /* i18n-ignore */
                    }
                  </p>
                  <p className="type-caption text-fg-muted">
                    {
                      selectedVersion
                        ? `${new Date(selectedVersion.createdAt ?? "").toLocaleString()} · ${t("historyPanel.screenCount", { count: previewFiles.length })}`
                        : "Snapshot unavailable" /* i18n-ignore */
                    }
                  </p>
                </>
              )}
            </div>

            <ScrollArea className="flex-1">
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                {versionDetailPending ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="aspect-video w-full" />
                  ))
                ) : versionDetailFailed ? (
                  <LoadError
                    message={t("designEditor.versionHistory.loadVersionError")}
                    onRetry={() => void versionQuery.refetch()}
                  />
                ) : previewFiles.length ? (
                  previewFiles.map((file) => (
                    <div key={file.id ?? file.filename} className="min-w-0">
                      <div className="overflow-hidden rounded-card border border-line">
                        <DesignThumbnail
                          html={file.content}
                          designId={designId}
                        />
                      </div>
                      <p className="type-caption truncate text-fg-muted">
                        {file.filename}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="type-caption col-span-full py-12 text-center text-fg-muted">
                    {"No screen previews in this snapshot" /* i18n-ignore */}
                  </div>
                )}
              </div>
            </ScrollArea>

            {canRestore ? (
              <div className="border-t border-line-subtle p-3">
                <Button
                  className="w-full"
                  onClick={() => void handleRestore()}
                  disabled={
                    restoreVersion.isPending ||
                    versionDetailPending ||
                    !selectedVersion
                  }
                >
                  {restoreVersion.isPending ? <Spinner /> : <ResetIcon />}
                  {"Restore this version" /* i18n-ignore */}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <ScrollArea className="min-h-0 flex-1">
            {versionsQuery.isLoading ? (
              <div className="flex flex-col gap-2 p-3">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="h-16">
                    <Skeleton className="h-full w-full" />
                  </div>
                ))}
              </div>
            ) : versionsQuery.isError && !versions.length ? (
              <LoadError
                message={t("designEditor.versionHistory.loadListError")}
                onRetry={() => void versionsQuery.refetch()}
              />
            ) : versions.length ? (
              <div className="p-2">
                {versions.map((version) => (
                  <Item
                    key={version.id}
                    render={<button type="button" />}
                    onClick={() => setSelectedVersionId(version.id)}
                  >
                    <ItemMedia>
                      <Badge dot color="accent" aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{versionTitle(version, t)}</ItemTitle>
                      <ItemDescription>
                        {formatRelativeTime(version.createdAt, t, formatters)}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <span className="type-caption text-fg-muted">
                        {t("historyPanel.screenCount", {
                          count: version.screenCount,
                        })}
                      </span>
                    </ItemActions>
                  </Item>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 p-6 text-center">
                <CounterClockwiseClockIcon className="text-fg-subtle" />
                <p className="type-label">
                  {"No saved versions yet" /* i18n-ignore */}
                </p>
              </div>
            )}
          </ScrollArea>
        )}
      </DrawerPopup>
    </Drawer>
  );
}

export default HistoryPanel;
