import { useFormatters } from "@agent-native/core/client/i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  BULK_ACTIONS_COPY,
  bulkActionActionName,
  bulkActionConfirmCopy,
  bulkActionDisplayQuery,
  bulkActionDisplayText,
  bulkActionIsEditable,
  bulkActionShowsSpinner,
  bulkActionStatusCount,
  visibleBulkActions,
  type BulkActionRecord,
} from "../../../shared/bulk-actions";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Skeleton } from "../ui/skeleton";
import { MailConfirmDialog } from "./MailConfirmDialog";

function errorMessage(error: unknown, fallback: string): string {
  return (
    actionErrorMessage(error) ||
    (error instanceof Error && error.message) ||
    fallback
  );
}

export function BulkActionsDialog({
  open,
  onClose,
  onRestoreThreads,
  t,
}: {
  open: boolean;
  onClose: () => void;
  /** Restores the run's threads through the app's normal triage path. */
  onRestoreThreads: (threadIds: string[]) => void | Promise<unknown>;
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  const { formatNumber } = useFormatters();
  const listQuery = useActionQuery<{ actions: BulkActionRecord[] }>(
    "list-bulk-actions",
    {},
    { enabled: open, staleTime: 0, retry: false },
  );
  const undoMutation = useActionMutation<
    { action: BulkActionRecord; threadIds: string[] },
    { id: string; operation: "begin" | "complete" }
  >("undo-bulk-action");
  const statusMutation = useActionMutation<
    { action: BulkActionRecord },
    { id: string; status: BulkActionRecord["status"] }
  >("update-bulk-action");
  const [pending, setPending] = useState<BulkActionRecord | null>(null);
  const [undoError, setUndoError] = useState("");
  const [rollbackFailedIds, setRollbackFailedIds] = useState<Set<string>>(
    () => new Set(),
  );
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const undoingIdsRef = useRef(new Set<string>());
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
  }, [open, listQuery.data?.actions]);
  const actions = useMemo(
    () => visibleBulkActions(listQuery.data?.actions ?? [], now),
    [listQuery.data?.actions, now],
  );
  useEffect(() => {
    if (!rollbackFailedIds.size) return;
    setRollbackFailedIds((current) => {
      let changed = false;
      const next = new Set(current);
      for (const id of current) {
        const match = actions.find((item) => item.id === id);
        if (!match || match.status !== "reverting") {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [actions, rollbackFailedIds.size]);
  useEffect(() => {
    rowRefs.current.length = actions.length;
  }, [actions.length]);
  const confirm = pending
    ? bulkActionConfirmCopy(
        pending.status === "reverting" && rollbackFailedIds.has(pending.id)
          ? { ...pending, status: "applied" }
          : pending,
      )
    : null;

  const focusRow = useCallback((startIndex: number, step: 1 | -1 = 1) => {
    const count = rowRefs.current.length;
    if (!count) return;
    for (let offset = 0; offset < count; offset += 1) {
      const candidate =
        (((startIndex + offset * step) % count) + count) % count;
      const row = rowRefs.current[candidate];
      if (row && !row.disabled) {
        row.focus();
        return;
      }
    }
  }, []);

  const onRowKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const key = event.key;
      const lower = key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && lower === "u") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!actions.length) return;
      const target = event.target as HTMLElement | null;
      const index = rowRefs.current.findIndex((row) => row === target);
      const isCtrlOnly = event.ctrlKey && !event.metaKey && !event.altKey;
      const isPlain = !event.metaKey && !event.ctrlKey && !event.altKey;
      if (
        (key === "Tab" && event.shiftKey) ||
        key === "ArrowUp" ||
        (!event.shiftKey && lower === "k" && (isPlain || isCtrlOnly)) ||
        (!event.shiftKey && lower === "p" && isCtrlOnly)
      ) {
        event.preventDefault();
        event.stopPropagation();
        focusRow(index < 0 ? actions.length - 1 : index - 1, -1);
        return;
      }
      if (
        (key === "Tab" && !event.shiftKey) ||
        key === "ArrowDown" ||
        (!event.shiftKey && lower === "j" && (isPlain || isCtrlOnly)) ||
        (!event.shiftKey && lower === "n" && isCtrlOnly)
      ) {
        event.preventDefault();
        event.stopPropagation();
        focusRow(index < 0 ? 0 : index + 1, 1);
      }
    },
    [actions.length, focusRow],
  );

  const runUndo = useCallback(
    async (record: BulkActionRecord) => {
      if (undoingIdsRef.current.has(record.id)) return;
      undoingIdsRef.current.add(record.id);
      setUndoError("");
      try {
        const result = await undoMutation.mutateAsync({
          id: record.id,
          operation: "begin",
        });
        try {
          // The run is only undone once every thread is back; a refused restore
          // must not be recorded as done.
          if (result.threadIds.length) await onRestoreThreads(result.threadIds);
        } catch (error) {
          let rollbackError: unknown;
          let rollbackFailed = false;
          try {
            await statusMutation.mutateAsync({
              id: record.id,
              status: record.status,
            });
          } catch (cause) {
            rollbackError = cause;
            rollbackFailed = true;
          }
          if (rollbackFailed) {
            setRollbackFailedIds((current) => {
              const next = new Set(current);
              next.add(record.id);
              return next;
            });
            const restoreMsg = errorMessage(
              error,
              t("mail.compose.gmailActionError"),
            );
            const rollbackMsg = errorMessage(
              rollbackError,
              t("mail.compose.gmailActionError"),
            );
            setUndoError(`${restoreMsg} (${rollbackMsg})`);
            return;
          }
          throw error;
        }
        try {
          await undoMutation.mutateAsync({
            id: record.id,
            operation: "complete",
          });
        } catch (error) {
          setRollbackFailedIds((current) => new Set(current).add(record.id));
          throw error;
        }
        setRollbackFailedIds((current) => {
          if (!current.has(record.id)) return current;
          const next = new Set(current);
          next.delete(record.id);
          return next;
        });
      } catch (error) {
        setUndoError(errorMessage(error, t("mail.compose.gmailActionError")));
      } finally {
        undoingIdsRef.current.delete(record.id);
        setPending(null);
        void listQuery.refetch();
      }
    },
    [listQuery, onRestoreThreads, statusMutation, t, undoMutation],
  );

  if (!open) return null;

  const listLoading = Boolean(
    listQuery.isPending && !listQuery.data && !listQuery.error,
  );
  const listError = listQuery.error
    ? errorMessage(listQuery.error, t("mail.compose.gmailActionError"))
    : "";

  return (
    <>
      <Dialog open onOpenChange={(next) => (next ? undefined : onClose())}>
        <DialogContent
          className="max-w-xl"
          data-bulk-actions-dialog
          onKeyDown={onRowKeyDown}
        >
          <DialogTitle className="text-base font-semibold">
            {t("bulkActions.header" /* i18n-key-ignore */, {
              defaultValue: BULK_ACTIONS_COPY.header,
            })}
          </DialogTitle>
          {listLoading ? (
            <div
              className="mt-2 grid gap-2"
              data-bulk-actions-loading
              aria-busy="true"
            >
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : listError ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-destructive" role="alert">
                {listError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void listQuery.refetch()}
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            </div>
          ) : (
            <p
              className="text-sm text-muted-foreground"
              data-bulk-actions-subheader
            >
              {actions.length === 0
                ? t("bulkActions.empty" /* i18n-key-ignore */, {
                    defaultValue: BULK_ACTIONS_COPY.empty,
                  })
                : t("bulkActions.history", {
                    defaultValue: BULK_ACTIONS_COPY.history,
                  })}
            </p>
          )}
          {undoError ? (
            <p className="text-sm text-destructive" role="alert">
              {undoError}
            </p>
          ) : null}
          {!listLoading && !listError && actions.length > 0 ? (
            <div
              className="mt-2 grid gap-1 border-t border-border/60 pt-2"
              data-bulk-actions-table
              onKeyDown={onRowKeyDown}
            >
              {actions.map((record, index) => {
                const retryableRevert =
                  record.status === "reverting" &&
                  rollbackFailedIds.has(record.id);
                const editable =
                  bulkActionIsEditable(record) || retryableRevert;
                const actionName = retryableRevert
                  ? BULK_ACTIONS_COPY.undoOk
                  : bulkActionActionName(record);
                const spinner =
                  !retryableRevert && bulkActionShowsSpinner(record);
                return (
                  <button
                    className="grid w-full grid-cols-[1fr_1fr_auto_auto] items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-60"
                    data-bulk-action-row
                    data-bulk-action-status={record.status}
                    disabled={!editable || spinner}
                    key={record.id}
                    onClick={() => setPending(record)}
                    ref={(element) => {
                      rowRefs.current[index] = element;
                    }}
                    type="button"
                  >
                    <span className="truncate font-medium text-foreground">
                      {bulkActionDisplayText(record)}
                    </span>
                    <span
                      className="truncate text-muted-foreground"
                      title={bulkActionDisplayQuery(record)}
                    >
                      {bulkActionDisplayQuery(record)}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {record.status === "applied" && record.threadCount === 0
                        ? ""
                        : bulkActionStatusCount(record, {
                            formatNumber,
                            ofMany: (count) =>
                              t("mail.status.bulkActionTotalUnknown", {
                                defaultValue: "{{count}} of many",
                                count,
                              }),
                            of: (count, total) =>
                              t("mail.status.updatingCounts", {
                                defaultValue: "{{loaded}} of {{total}}",
                                loaded: count,
                                total,
                              }),
                          })}
                    </span>
                    <span
                      className={
                        editable && !spinner
                          ? "text-primary"
                          : "text-muted-foreground"
                      }
                    >
                      {actionName}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
          <p className="mt-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
            {t("bulkActions.footerLead", {
              defaultValue: BULK_ACTIONS_COPY.footerLead,
            })}{" "}
            <kbd className="rounded border border-border px-1 font-sans">
              ⌘K
            </kbd>{" "}
            {t("bulkActions.footerTail" /* i18n-key-ignore */, {
              defaultValue: BULK_ACTIONS_COPY.footerTail,
            })}
          </p>
        </DialogContent>
      </Dialog>
      <MailConfirmDialog
        cancelLabel={confirm?.cancel ?? BULK_ACTIONS_COPY.cancelOk}
        confirmLabel={confirm?.ok ?? BULK_ACTIONS_COPY.undoOk}
        description={confirm?.text}
        onConfirm={() => {
          if (pending) void runUndo(pending);
        }}
        onOpenChange={(next) => {
          if (!next) setPending(null);
        }}
        open={Boolean(pending && confirm)}
        title={confirm?.title ?? BULK_ACTIONS_COPY.undoTitle}
      />
    </>
  );
}
