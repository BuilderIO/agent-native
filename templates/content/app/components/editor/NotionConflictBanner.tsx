import { useT } from "@agent-native/core/client/i18n";
import { IconAlertTriangle, IconLoader2 } from "@tabler/icons-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  isDocumentSyncStatusCurrent,
  useDocumentSyncStatus,
  useResolveDocumentSyncConflict,
} from "@/hooks/use-notion";

interface NotionConflictBannerProps {
  documentId: string;
  canEdit?: boolean;
}

export function NotionConflictBanner({
  documentId,
  canEdit = true,
}: NotionConflictBannerProps) {
  const t = useT();
  const {
    data: syncStatus,
    isFetchedAfterMount: syncStatusReadSinceMount,
    status: syncStatusState,
    dataUpdatedAt: syncStatusAnsweredAt,
  } = useDocumentSyncStatus(canEdit ? documentId : null);
  const resolveConflict = useResolveDocumentSyncConflict(documentId);
  const [direction, setDirection] = useState<"pull" | "push" | null>(null);

  // Both choices overwrite one side, so the banner shows only for a current
  // answer: a conflict cached by an earlier visit may have cleared since.
  if (
    !canEdit ||
    !syncStatus?.hasConflict ||
    !isDocumentSyncStatusCurrent({
      status: syncStatusState,
      isFetchedAfterMount: syncStatusReadSinceMount,
      dataUpdatedAt: syncStatusAnsweredAt,
    })
  ) {
    return null;
  }

  const handleResolve = async (dir: "pull" | "push") => {
    setDirection(dir);
    try {
      await resolveConflict.mutateAsync({ documentId, direction: dir });
      toast.success(
        dir === "pull"
          ? t("editor.notionConflictResolvedPulled")
          : t("editor.notionConflictResolvedPushed"),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("editor.notionConflictResolveFailed"),
      );
    } finally {
      setDirection(null);
    }
  };

  const isWorking = resolveConflict.isPending;

  return (
    <div className="shrink-0 px-4 pt-12 sm:px-8 sm:pt-14 md:px-16">
      <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-warning/80 dark:bg-amber-500/10 px-3 py-1.5">
        <IconAlertTriangle
          size={14}
          className="shrink-0 text-amber-600 dark:text-warning-border"
        />
        <span className="text-xs text-warning-foreground dark:text-amber-100 mr-auto">
          {t("editor.notionConflictBothSidesChanged")}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs text-warning-foreground hover:bg-amber-200/60 dark:text-amber-100 dark:hover:bg-amber-800/40"
          onClick={() => handleResolve("pull")}
          disabled={isWorking}
        >
          {direction === "pull" ? (
            <IconLoader2 size={12} className="mr-1 animate-spin" />
          ) : null}
          {t("editor.notionConflictUseNotion")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs text-warning-foreground hover:bg-amber-200/60 dark:text-amber-100 dark:hover:bg-amber-800/40"
          onClick={() => handleResolve("push")}
          disabled={isWorking}
        >
          {direction === "push" ? (
            <IconLoader2 size={12} className="mr-1 animate-spin" />
          ) : null}
          {t("editor.notionConflictUseLocal")}
        </Button>
      </div>
    </div>
  );
}
