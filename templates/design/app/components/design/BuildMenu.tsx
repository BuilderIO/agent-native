import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Checkbox } from "@agent-native/toolkit/ui/base-ui/checkbox";
import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Cross2Icon } from "@radix-ui/react-icons";
import { BUILD_FRAME_CHANGES_KEY } from "@shared/build-status";
import { changeKey, type PendingChange } from "@shared/pending-changes";
import { useState } from "react";

import { useReportAnStudioLimit } from "@/lib/an-studio-limit";
import type { PendingChangesState } from "@/pages/design-editor/use-pending-changes";

export interface BuildMenuProps {
  designId: string;
  pending: PendingChangesState;
  agentBusy: boolean;
  triggerClassName?: string;
}

export function useRunFrameBuild(designId: string) {
  const t = useT();
  const reportLimit = useReportAnStudioLimit();
  const build = useActionMutation("build-frame-changes", {
    mutationKey: BUILD_FRAME_CHANGES_KEY,
  });
  const run = (frameIds?: string[]) =>
    build.mutate(
      { designId, frameIds },
      {
        onSuccess: (result) =>
          toast.add(
            result.sentCount > 0
              ? { type: "success", title: t("designEditor.build.finished") }
              : {
                  type: "warning",
                  title: t("designEditor.build.nothingToBuild"),
                },
          ),
        onError: (error) => {
          if (!reportLimit(error))
            toast.add({ type: "error", title: error.message });
        },
      },
    );
  return { run, isPending: build.isPending };
}

function elementTag(html: string): string {
  return /^<([a-z][a-z0-9-]*)/i.exec(html)?.[1] ?? "";
}

export function BuildMenu({
  designId,
  pending,
  agentBusy,
  triggerClassName,
}: BuildMenuProps) {
  const t = useT();
  const { run, isPending: buildPending } = useRunFrameBuild(designId);
  const retry = useActionMutation("retry-frame-change");
  const [uncheckedFrames, setUncheckedFrames] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const frameGroups = [
    ...pending.changes.reduce(
      (groups, change) =>
        groups.set(change.frameId, [
          ...(groups.get(change.frameId) ?? []),
          change,
        ]),
      new Map<string, PendingChange[]>(),
    ),
  ].map(([frameId, changes]) => ({ frameId, changes }));
  const checkedFrames = frameGroups
    .map((group) => group.frameId)
    .filter((frameId) => !uncheckedFrames.has(frameId));
  const setFrameChecked = (frameId: string, checked: boolean) =>
    setUncheckedFrames((current) => {
      const next = new Set(current);
      if (checked) next.delete(frameId);
      else next.add(frameId);
      return next;
    });
  const runBuild = () => run(checkedFrames);
  const [checkAppOpen, setCheckAppOpen] = useState(false);
  const retryMissed = () => retry.mutate({ designId }, { onSuccess: runBuild });
  const confirmCheckedRetry = () => {
    setCheckAppOpen(false);
    retryMissed();
  };
  const buildQuery = useActionQuery("read-build-batch", { designId }).data;
  const batch = buildQuery?.batch;
  const lastBuild = batch
    ? {
        changedFiles: batch.changedFiles,
        changes: batch.changes,
        counts: {
          landed: batch.changes.filter((c) => c.status === "landed").length,
          missed: batch.changes.filter((c) => c.status === "missed").length,
          waiting: batch.changes.filter((c) => c.status === "sent").length,
        },
      }
    : null;
  const statusLabel = {
    landed: t("designEditor.build.statusLanded"),
    missed: t("designEditor.build.statusMissed"),
    sent: t("designEditor.build.statusSent"),
    unconfirmed: t("designEditor.build.statusFailed"),
    error: t("designEditor.build.statusFailed"),
  };
  const statusOf = (change: PendingChange) => {
    const sent = buildQuery?.statusByKey[changeKey(change)];
    return sent ? statusLabel[sent] : t("designEditor.build.statusNotSent");
  };
  const dismiss = (change: PendingChange) => {
    if (!pending.dismiss(change))
      toast.add({
        type: "error",
        title: t("designEditor.build.cannotDismiss"),
      });
  };
  const pendingFor = (key: string) =>
    pending.changes.find((change) => changeKey(change) === key);
  const discardMissed = (key: string) => {
    const change = pendingFor(key);
    if (change) dismiss(change);
  };
  const label = (change: PendingChange) =>
    change.property === "text"
      ? t("designEditor.build.text")
      : change.property === "add"
        ? t("designEditor.build.added")
        : change.property === "remove"
          ? t("designEditor.build.removed")
          : change.property;
  return (
    <>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              size="sm"
              className={triggerClassName}
              data-testid="design-build-menu-trigger"
            />
          }
        >
          {t("designEditor.build.trigger")}
        </PopoverTrigger>
        <PopoverPopup
          align="end"
          sideOffset={8}
          className="z-[100010] max-h-80 w-80 overflow-y-auto p-1"
        >
          {pending.status === "error" ? (
            <p className="px-2 py-1.5 text-xs text-destructive" role="alert">
              {t("designEditor.build.loadError")}
            </p>
          ) : null}
          <ul>
            {frameGroups.map(({ frameId, changes }) => (
              <li key={frameId}>
                <Field>
                  <FieldLabel className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium">
                    <Checkbox
                      checked={!uncheckedFrames.has(frameId)}
                      onCheckedChange={(checked) =>
                        setFrameChecked(frameId, checked)
                      }
                    />
                    <span className="min-w-0 truncate">
                      {pending.titleByFrame[frameId] ?? frameId}
                    </span>
                  </FieldLabel>
                </Field>
                <ul>
                  {changes.map((change) => (
                    <li
                      key={`${change.frameId}:${change.nodeId}:${change.property}`}
                      className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent"
                    >
                      <span className="w-16 shrink-0 truncate text-muted-foreground">
                        {label(change)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {change.property === "add" ||
                        change.property === "remove" ? (
                          elementTag(
                            change.property === "add"
                              ? change.after
                              : change.before,
                          )
                        ) : (
                          <>
                            <span className="text-muted-foreground line-through">
                              {change.before}
                            </span>
                            {" → "}
                            {change.after}
                          </>
                        )}
                      </span>
                      <span
                        className="shrink-0 text-muted-foreground"
                        data-testid="design-build-change-status"
                      >
                        {statusOf(change)}
                      </span>
                      {change.scope === "all-copies" ? null : (
                        <span className="shrink-0 rounded-sm bg-muted px-1 text-muted-foreground">
                          {t("designEditor.build.justThisOne")}
                        </span>
                      )}
                      <IconButton
                        variant="ghost"
                        color="gray"
                        size="sm"
                        className="shrink-0"
                        aria-label={t("designEditor.build.dismiss")}
                        onClick={() => dismiss(change)}
                      >
                        <Cross2Icon aria-hidden="true" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {pending.truncated ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              {t("designEditor.build.truncated")}
            </p>
          ) : null}
          {lastBuild ? (
            <div className="border-t border-border px-2 py-1.5 text-xs">
              <p>
                {t("designEditor.build.result", {
                  landed: lastBuild.counts.landed,
                  missed: lastBuild.counts.missed,
                  waiting: lastBuild.counts.waiting,
                })}
              </p>
              <p className="text-muted-foreground">
                {lastBuild.changedFiles
                  ? t("designEditor.build.files", {
                      files: lastBuild.changedFiles.join(", "),
                    })
                  : t("designEditor.build.filesUnknown")}
              </p>
              <ul className="mt-1">
                {lastBuild.changes.map((change, index) => (
                  <li
                    key={`${change.frameId}:${change.file}:${change.property}:${index}`}
                    className="flex justify-between gap-2"
                  >
                    <span className="truncate">{change.file}</span>
                    <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
                      {statusLabel[change.status]}
                      {!agentBusy &&
                      (change.status === "missed" ||
                        (change.status === "unconfirmed" &&
                          !buildQuery?.running)) ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={retry.isPending}
                            onClick={
                              change.status === "unconfirmed"
                                ? () => setCheckAppOpen(true)
                                : retryMissed
                            }
                          >
                            {t("designEditor.build.retry")}
                          </Button>
                          {pendingFor(change.key) ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardMissed(change.key)}
                            >
                              {t("designEditor.build.discard")}
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex justify-end border-t border-border p-1 pt-2">
            <Button
              size="sm"
              loading={buildPending}
              disabled={checkedFrames.length === 0}
              onClick={runBuild}
            >
              {t("designEditor.build.run")}
            </Button>
          </div>
        </PopoverPopup>
      </Popover>
      <AlertDialog open={checkAppOpen} onOpenChange={setCheckAppOpen}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("designEditor.build.checkAppTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("designEditor.build.checkAppDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("designEditor.build.checkAppCancel")}
            </AlertDialogCancel>
            <Button loading={retry.isPending} onClick={confirmCheckedRetry}>
              {t("designEditor.build.retry")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}
