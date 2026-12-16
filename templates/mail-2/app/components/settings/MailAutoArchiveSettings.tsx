import { useT } from "@agent-native/core/client/i18n";
import { SettingsGroup } from "@agent-native/toolkit/app/settings/SettingsRow";
import {
  formatLocaleDateTime,
  useReaderLocale,
} from "@agent-native/toolkit/app/shared/reader-locale";
import { IconDots } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import {
  AUTO_ARCHIVE_SAMPLE_ACCOUNT,
  autoArchiveRulePatchSchema,
  type AutoArchiveCounts,
  type AutoArchiveLogEntry,
  type AutoArchiveMatchMode,
  type AutoArchivePreviewRow,
  type AutoArchiveRuleView,
  type AutoArchiveRunSummary,
  type AutoArchiveVerdict,
} from "../../../shared/mail-auto-archive.js";
import type { MailConnectionState } from "../../../shared/mail-connection-state.js";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { MAIL_ADD_ACCOUNTS_PATH } from "../../lib/settings-panel-path";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Skeleton } from "../ui/skeleton";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

type Translate = ReturnType<typeof useT>;

type PreviewResult = {
  counts: AutoArchiveCounts;
  hasMore: boolean;
  rows: AutoArchivePreviewRow[];
};

const RUN_ERROR_KEYS: Record<string, string> = {
  ai_not_configured: "aiNotConfigured",
  ai_failed: "aiFailed",
  ai_limit: "aiLimit",
  unreadable: "unreadable",
  rule_changed: "ruleChanged",
  rule_not_previewed: "ruleChanged",
  auto_archive_rule_changed: "ruleChanged",
  gmail_write_scope_required: "writeScope",
  gmail_reconnect_required: "reconnect",
  gmail_connection_required: "reconnect",
  gmail_connection_unavailable: "reconnect",
};

function runErrorCopy(t: Translate, code: string | null): string | null {
  if (!code) return null;
  return t(`mail.autoArchive.error.${RUN_ERROR_KEYS[code] ?? "generic"}`);
}

/** When an auto-archive run or log entry happened, in the reader's locale. */
export function formatAutoArchiveTime(value: number, locale: string): string {
  return formatLocaleDateTime(value, locale, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function RunStatus({
  run,
  t,
}: {
  run: AutoArchiveRunSummary | null;
  t: Translate;
}) {
  const locale = useReaderLocale();
  if (!run) {
    return <span>{t("mail.autoArchive.notRunYet")}</span>;
  }
  if (run.status === "running") {
    return <span>{t("mail.autoArchive.running")}</span>;
  }
  const error = runErrorCopy(t, run.errorCode);
  return (
    <span
      className={run.status === "ok" ? undefined : "text-destructive"}
      data-auto-archive-run-status={run.status}
    >
      {t("mail.autoArchive.lastRun", {
        time: formatAutoArchiveTime(run.finishedAt ?? run.startedAt, locale),
        archived: run.archived,
        kept: run.kept,
      })}
      {run.unclear > 0
        ? ` ${t("mail.autoArchive.lastRunUnclear", { unclear: run.unclear })}`
        : ""}
      {error ? ` ${error}` : ""}
    </span>
  );
}

function PreviewGroup({
  title,
  rows,
  t,
}: {
  title: string;
  rows: readonly AutoArchivePreviewRow[];
  t: Translate;
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h4 className="text-xs font-medium text-foreground">{title}</h4>
      <ul className="mt-1 divide-y divide-border">
        {rows.map((row) => (
          <li
            className="grid gap-x-3 py-1.5 text-xs sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,12rem)]"
            data-auto-archive-preview-thread={row.threadId}
            data-auto-archive-verdict={row.verdict}
            key={row.threadId}
          >
            <span className="truncate text-foreground">
              {row.fromName || row.fromEmail}
            </span>
            <span className="truncate text-muted-foreground">
              {row.subject}
            </span>
            <span className="truncate text-muted-foreground">
              {t(`mail.autoArchive.reason.${row.reason}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RulePreview({ preview, t }: { preview: PreviewResult; t: Translate }) {
  const rowsFor = (verdict: AutoArchiveVerdict) =>
    preview.rows.filter((row) => row.verdict === verdict);
  const total = preview.counts.scanned;
  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      <p className="text-xs text-muted-foreground">
        {t(
          preview.hasMore
            ? "mail.autoArchive.checkedNewest"
            : "mail.autoArchive.checked",
          { total },
        )}
      </p>
      {preview.counts.archive === 0 ? (
        <p className="text-xs text-foreground">
          {t("mail.autoArchive.nothingWouldArchive")}
        </p>
      ) : null}
      <PreviewGroup
        rows={rowsFor("archive")}
        t={t}
        title={t("mail.autoArchive.wouldArchive", {
          total: preview.counts.archive,
        })}
      />
      <PreviewGroup
        rows={rowsFor("unclear")}
        t={t}
        title={t("mail.autoArchive.couldNotDecide", {
          total: preview.counts.unclear,
        })}
      />
      <PreviewGroup
        rows={rowsFor("keep")}
        t={t}
        title={t("mail.autoArchive.wouldKeep", {
          total: preview.counts.keep,
        })}
      />
    </div>
  );
}

function EditRuleDialog({
  rule,
  onClose,
  t,
}: {
  rule: AutoArchiveRuleView;
  onClose: () => void;
  t: Translate;
}) {
  const update = useActionMutation("manage-auto-archive-rule");
  const [name, setName] = useState(rule.name);
  const [prompt, setPrompt] = useState(rule.prompt);
  const [senders, setSenders] = useState(rule.senders.join(", "));
  const [matchMode, setMatchMode] = useState<AutoArchiveMatchMode>(
    rule.matchMode,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const pending = saving || update.isPending;
  const parsed = autoArchiveRulePatchSchema.safeParse({
    name,
    prompt,
    senders: senders
      .split(/[\s,]+/)
      .map((sender) => sender.trim())
      .filter(Boolean),
    matchMode,
  });
  const invalidFields = new Set(
    parsed.success
      ? []
      : parsed.error.issues.map((issue) => String(issue.path[0] ?? "")),
  );
  const fieldError = (field: "name" | "prompt" | "senders") =>
    invalidFields.has(field)
      ? t(
          field === "name"
            ? "mail.autoArchive.nameInvalid"
            : field === "prompt"
              ? "mail.autoArchive.promptInvalid"
              : "mail.autoArchive.sendersInvalid",
        )
      : null;

  const save = async () => {
    if (savingRef.current || !parsed.success) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await update.mutateAsync({
        operation: "update",
        id: rule.id,
        ...parsed.data,
      });
      onClose();
    } catch (saveError) {
      setError(
        actionErrorMessage(saveError) ?? t("mail.autoArchive.saveFailed"),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !savingRef.current) onClose();
      }}
    >
      <DialogContent closeDisabled={pending}>
        <DialogHeader>
          <DialogTitle>{t("mail.autoArchive.editTitle")}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              (event.metaKey || event.ctrlKey) &&
              !event.repeat &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void save();
            }
          }}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="space-y-3">
            <label className="grid gap-1.5 text-sm">
              <span>{t("mail.autoArchive.nameLabel")}</span>
              <Input
                aria-invalid={invalidFields.has("name")}
                disabled={pending}
                onChange={(event) => setName(event.target.value)}
                value={name}
              />
              {fieldError("name") ? (
                <span className="text-xs text-destructive" role="alert">
                  {fieldError("name")}
                </span>
              ) : null}
            </label>
            <label className="grid gap-1.5 text-sm">
              <span>{t("mail.autoArchive.promptLabel")}</span>
              <Textarea
                aria-invalid={invalidFields.has("prompt")}
                disabled={pending}
                onChange={(event) => setPrompt(event.target.value)}
                rows={3}
                value={prompt}
              />
              {fieldError("prompt") ? (
                <span className="text-xs text-destructive" role="alert">
                  {fieldError("prompt")}
                </span>
              ) : null}
            </label>
            <label className="grid gap-1.5 text-sm">
              <span>{t("mail.autoArchive.sendersLabel")}</span>
              <Input
                aria-invalid={invalidFields.has("senders")}
                disabled={pending}
                onChange={(event) => setSenders(event.target.value)}
                placeholder={t("mail.autoArchive.sendersPlaceholder")}
                value={senders}
              />
              {fieldError("senders") ? (
                <span className="text-xs text-destructive" role="alert">
                  {fieldError("senders")}
                </span>
              ) : null}
            </label>
            <div className="grid gap-1.5 text-sm">
              <span>{t("mail.autoArchive.modeLabel")}</span>
              <Select
                disabled={pending}
                onValueChange={(value) =>
                  setMatchMode(value as AutoArchiveMatchMode)
                }
                value={matchMode}
              >
                <SelectTrigger aria-label={t("mail.autoArchive.modeLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="automated">
                    {t("mail.autoArchive.modeAutomated")}
                  </SelectItem>
                  <SelectItem value="described">
                    {t("mail.autoArchive.modeDescribed")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              disabled={pending}
              onClick={() => {
                if (!savingRef.current) onClose();
              }}
              type="button"
              variant="ghost"
            >
              {t("mail.autoArchive.cancel")}
            </Button>
            <Button disabled={!parsed.success || pending} type="submit">
              {t("mail.autoArchive.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RuleRow({
  rule,
  pendingReview,
  t,
}: {
  rule: AutoArchiveRuleView;
  pendingReview: { id: string; total: number } | undefined;
  t: Translate;
}) {
  const decidePending = useActionMutation("decide-mail-pending-change", {
    uiOnly: true,
  });
  const previewMutation = useActionMutation("preview-auto-archive-rule");
  const enableMutation = useActionMutation("set-auto-archive-rule-enabled");
  const runMutation = useActionMutation("run-auto-archive-rule");
  const manageMutation = useActionMutation("manage-auto-archive-rule");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deleteBusyRef = useRef(false);
  const previewBusyRef = useRef(false);
  const runBusyRef = useRef(false);
  const enableBusyRef = useRef(false);
  const [previewPending, setPreviewPending] = useState(false);
  const [runPending, setRunPending] = useState(false);
  const [error, setError] = useState("");

  const guarded = async (run: () => Promise<unknown>, fallback: string) => {
    setError("");
    try {
      await run();
    } catch (failure) {
      setError(actionErrorMessage(failure) ?? t(fallback));
    }
  };
  const confirmDelete = async () => {
    if (deleteBusyRef.current) return;
    deleteBusyRef.current = true;
    setDeletePending(true);
    setDeleteError("");
    try {
      await manageMutation.mutateAsync({
        operation: "delete",
        id: rule.id,
      });
      setDeleting(false);
    } catch (failure) {
      setDeleteError(
        actionErrorMessage(failure) ?? t("mail.autoArchive.saveFailed"),
      );
    } finally {
      deleteBusyRef.current = false;
      setDeletePending(false);
    }
  };
  const runPreview = async () => {
    if (previewBusyRef.current) return;
    previewBusyRef.current = true;
    setPreviewPending(true);
    try {
      await guarded(async () => {
        setPreview(null);
        setPreview(
          (await previewMutation.mutateAsync({ id: rule.id })) as PreviewResult,
        );
      }, "mail.autoArchive.previewFailed");
    } finally {
      previewBusyRef.current = false;
      setPreviewPending(false);
    }
  };
  const runNow = async () => {
    if (runBusyRef.current) return;
    runBusyRef.current = true;
    setRunPending(true);
    try {
      await guarded(
        () => runMutation.mutateAsync({ id: rule.id }),
        "mail.autoArchive.runFailed",
      );
    } finally {
      runBusyRef.current = false;
      setRunPending(false);
    }
  };

  const enabled = enableMutation.isPending
    ? Boolean(enableMutation.variables?.enabled)
    : rule.enabled;
  const canToggle = rule.enabled || rule.previewCurrent;
  const toggle = (
    <Switch
      aria-label={t("mail.autoArchive.turnOn", { name: rule.name })}
      checked={enabled}
      data-auto-archive-toggle={rule.id}
      disabled={!canToggle}
      onCheckedChange={(next) => {
        if (enableBusyRef.current) return;
        enableBusyRef.current = true;
        void guarded(
          () => enableMutation.mutateAsync({ id: rule.id, enabled: next }),
          "mail.autoArchive.saveFailed",
        ).finally(() => {
          enableBusyRef.current = false;
        });
      }}
    />
  );

  return (
    <div
      className="px-5 py-4 sm:px-6"
      data-auto-archive-rule={rule.id}
      data-auto-archive-rule-enabled={rule.enabled}
    >
      <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
        <div className="w-full min-w-0 flex-1 basis-full sm:basis-0">
          <h3 className="truncate text-sm font-medium text-foreground">
            {rule.name}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{rule.prompt}</p>
          {rule.senders.length ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {rule.senders.join(", ")}
            </p>
          ) : null}
          {rule.exclusions.length ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {t("mail.autoArchive.exclusions", {
                examples: rule.exclusions
                  .map(({ note, subject, from }) => note || subject || from)
                  .join(", "),
              })}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground">
            {rule.enabled ? (
              <RunStatus run={rule.lastRun} t={t} />
            ) : pendingReview ? (
              t("mail.autoArchive.wouldArchive", { total: pendingReview.total })
            ) : rule.previewCurrent ? (
              t("mail.autoArchive.readyToTurnOn")
            ) : (
              t("mail.autoArchive.previewNeeded")
            )}
          </p>
        </div>
        <Button
          disabled={previewPending || previewMutation.isPending}
          onClick={() => void runPreview()}
          size="sm"
          type="button"
          variant="outline"
        >
          {previewPending || previewMutation.isPending
            ? t("mail.autoArchive.previewing")
            : t("mail.autoArchive.preview")}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={t("mail.autoArchive.moreActions", {
                name: rule.name,
              })}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconDots aria-hidden="true" size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={!rule.enabled || runPending || runMutation.isPending}
              onSelect={() => void runNow()}
            >
              {t("mail.autoArchive.runNow")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              {t("mail.autoArchive.edit")}
            </DropdownMenuItem>
            {rule.exclusions.length ? (
              <DropdownMenuItem
                onSelect={() =>
                  void guarded(
                    () =>
                      manageMutation.mutateAsync({
                        operation: "update",
                        id: rule.id,
                        clearExclusions: true,
                      }),
                    "mail.autoArchive.saveFailed",
                  )
                }
              >
                {t("mail.autoArchive.clearExclusions")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              onSelect={() => {
                setDeleteError("");
                setDeleting(true);
              }}
            >
              {t("mail.autoArchive.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {pendingReview ? (
          <>
            <Button
              size="sm"
              variant="ghost"
              disabled={decidePending.isPending}
              onClick={() =>
                void guarded(
                  () =>
                    decidePending.mutateAsync({
                      id: pendingReview.id,
                      decision: "dismiss",
                    }),
                  "mail.autoArchive.saveFailed",
                )
              }
            >
              {t("mail.autoArchive.cancel")}
            </Button>
            <Button
              size="sm"
              disabled={decidePending.isPending}
              onClick={() =>
                void guarded(
                  () =>
                    decidePending.mutateAsync({
                      id: pendingReview.id,
                      decision: "approve",
                    }),
                  "mail.autoArchive.saveFailed",
                )
              }
            >
              {t("mail.autoArchive.turnOn", { name: rule.name })}
            </Button>
          </>
        ) : canToggle ? (
          toggle
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>{toggle}</span>
              </TooltipTrigger>
              <TooltipContent>
                {t("mail.autoArchive.previewNeeded")}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      {error ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {preview ? <RulePreview preview={preview} t={t} /> : null}
      {editing ? (
        <EditRuleDialog onClose={() => setEditing(false)} rule={rule} t={t} />
      ) : null}
      <AlertDialog
        onOpenChange={(open) => {
          if (deleteBusyRef.current) return;
          if (!open) setDeleteError("");
          setDeleting(open);
        }}
        open={deleting}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("mail.autoArchive.deleteTitle", { name: rule.name })}
            </AlertDialogTitle>
          </AlertDialogHeader>
          {deleteError ? (
            <p className="text-sm text-destructive" role="alert">
              {deleteError}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePending}>
              {t("mail.autoArchive.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deletePending}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {t("mail.autoArchive.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function logStatusCopy(
  t: Translate,
  entry: AutoArchiveLogEntry,
  locale: string,
): string {
  return t(`mail.autoArchive.status.${entry.status}`, {
    time: formatAutoArchiveTime(entry.undoneAt ?? entry.createdAt, locale),
  });
}

function ActivityLog({
  entries,
  t,
}: {
  entries: readonly AutoArchiveLogEntry[];
  t: Translate;
}) {
  const locale = useReaderLocale();
  const undo = useActionMutation("undo-auto-archive");
  const [error, setError] = useState("");
  const [undoing, setUndoing] = useState(false);
  const undoBusyRef = useRef(false);
  const undoPending = undoing || undo.isPending;
  const undoable = entries.filter(
    ({ status }) => status === "archived" || status === "undo_failed",
  );
  const restore = async (logIds: string[], exclude = false) => {
    if (undoBusyRef.current) return;
    undoBusyRef.current = true;
    setUndoing(true);
    setError("");
    try {
      const result = (await undo.mutateAsync({
        logIds,
        ...(exclude ? { exclude } : {}),
      })) as {
        failed: number;
      };
      if (result.failed > 0) setError(t("mail.autoArchive.undoFailed"));
    } catch (failure) {
      setError(actionErrorMessage(failure) ?? t("mail.autoArchive.undoFailed"));
    } finally {
      undoBusyRef.current = false;
      setUndoing(false);
    }
  };
  if (entries.length === 0) return null;
  return (
    <SettingsGroup
      id="mail-settings-auto-archive-activity"
      title={t("mail.autoArchive.activityTitle")}
    >
      {undoable.length > 1 ? (
        <div className="flex justify-end px-5 pt-3 sm:px-6">
          <Button
            disabled={undoPending}
            onClick={() => void restore(undoable.map(({ id }) => id))}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("mail.autoArchive.undoAll")}
          </Button>
        </div>
      ) : null}
      {error ? (
        <p className="px-5 pt-2 text-xs text-destructive sm:px-6" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="divide-y divide-border">
        {entries.map((entry) => (
          <li
            className="flex items-center gap-3 px-5 py-2.5 sm:px-6"
            data-auto-archive-log={entry.threadId}
            data-auto-archive-log-status={entry.status}
            key={entry.id}
          >
            <div className="min-w-0 flex-1 text-xs">
              <p className="truncate text-foreground">
                <span className="font-medium">
                  {entry.fromName || entry.fromEmail}
                </span>{" "}
                <span className="text-muted-foreground">{entry.subject}</span>
              </p>
              <p className="truncate text-muted-foreground">
                {t("mail.autoArchive.logLine", {
                  rule: entry.ruleName,
                  reason: t(`mail.autoArchive.reason.${entry.reason}`),
                  status: logStatusCopy(t, entry, locale),
                })}
              </p>
            </div>
            {entry.status === "archived" || entry.status === "undo_failed" ? (
              <Button
                disabled={undoPending}
                onClick={() => void restore([entry.id], true)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("mail.autoArchive.undo")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </SettingsGroup>
  );
}

function RulesSkeleton() {
  return (
    <div className="space-y-2" data-auto-archive-skeleton>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

function AccountAutoArchive({
  accountEmail,
  sample,
  t,
}: {
  accountEmail: string;
  sample: boolean;
  t: Translate;
}) {
  const rulesQuery = useActionQuery(
    "list-auto-archive-rules",
    { accountEmail },
    { queryKeyScope: ["mail-auto-archive-rules", accountEmail] },
  );
  const pendingQuery = useActionQuery(
    "list-mail-pending-changes",
    {},
    { uiOnly: true },
  );
  const [logCursors, setLogCursors] = useState<string[]>([]);
  const cursor = logCursors.at(-1);
  const logQuery = useActionQuery(
    "list-auto-archive-log",
    { accountEmail, ...(cursor === undefined ? {} : { cursor }) },
    { uiOnly: true, queryKeyScope: ["mail-auto-archive-log", accountEmail] },
  );
  const rules = (
    rulesQuery.data as { rules: AutoArchiveRuleView[] } | undefined
  )?.rules;
  const logPage = logQuery.data as
    | { entries: AutoArchiveLogEntry[]; nextCursor: string | null }
    | undefined;
  const entries = logPage?.entries;
  const nextCursor = logPage?.nextCursor;
  const newRule = (
    <Button asChild size="sm" type="button" variant="outline">
      <Link to={sample ? "/home?sample=1&askAi=1" : "/home?askAi=1"}>
        {t("mail.autoArchive.newRule")}
      </Link>
    </Button>
  );

  if (rulesQuery.isPending) return <RulesSkeleton />;
  if (rulesQuery.isError || !rules) {
    return (
      <div className="flex items-center gap-3 text-sm" role="alert">
        <span className="text-destructive">
          {actionErrorMessage(rulesQuery.error) ??
            t("mail.autoArchive.loadFailed")}
        </span>
        <Button
          onClick={() => void rulesQuery.refetch()}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("mail.autoArchive.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsGroup
        id="mail-settings-auto-archive-rules"
        title={t("mail.autoArchive.rulesTitle")}
      >
        {rules.length === 0 ? (
          <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <span className="text-sm text-muted-foreground">
              {t("mail.autoArchive.empty")}
            </span>
            {newRule}
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {rules.map((rule) => {
                const pending = pendingQuery.data?.changes.find(
                  ({ payload }) =>
                    payload.kind === "rule" &&
                    payload.id === rule.id &&
                    payload.version === rule.version,
                );
                return (
                  <RuleRow
                    key={rule.id}
                    rule={rule}
                    t={t}
                    pendingReview={
                      pending?.payload.kind === "rule"
                        ? {
                            id: pending.id,
                            total: pending.payload.threadIds.length,
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
            <div className="flex justify-end border-t border-border px-5 py-3 sm:px-6">
              {newRule}
            </div>
          </>
        )}
      </SettingsGroup>
      {logQuery.isError && !logPage ? (
        <div className="flex items-center gap-3 text-sm" role="alert">
          <span className="text-destructive">
            {actionErrorMessage(logQuery.error) ??
              t("mail.autoArchive.logFailed")}
          </span>
          <Button
            onClick={() => void logQuery.refetch()}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("mail.autoArchive.retry")}
          </Button>
        </div>
      ) : logQuery.isPending ? (
        <RulesSkeleton />
      ) : (
        <ActivityLog entries={entries ?? []} t={t} />
      )}
      {logCursors.length > 0 || nextCursor ? (
        <div className="flex justify-end gap-2">
          {logCursors.length > 0 ? (
            <Button
              disabled={logQuery.isFetching}
              onClick={() => setLogCursors((current) => current.slice(0, -1))}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("integrations.back")}
            </Button>
          ) : null}
          {nextCursor ? (
            <Button
              disabled={logQuery.isFetching}
              onClick={() =>
                setLogCursors((current) =>
                  current.at(-1) === nextCursor
                    ? current
                    : [...current, nextCursor],
                )
              }
              size="sm"
              type="button"
              variant="outline"
            >
              {t("common.loadMore")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function MailAutoArchiveSettings() {
  const t = useT();
  const [searchParams] = useSearchParams();
  const sample = searchParams.get("sample") === "1";
  const connectionQuery = useActionQuery(
    "get-mail-connection-state",
    {},
    { enabled: !sample },
  );
  const accounts =
    (connectionQuery.data as MailConnectionState | undefined)?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  const [selected, setSelected] = useState("");
  const accountEmail = sample
    ? AUTO_ARCHIVE_SAMPLE_ACCOUNT
    : selected || accounts[0]?.accountEmail || "";

  if (!sample && connectionQuery.isPending) return <RulesSkeleton />;
  if (!accountEmail) {
    if (!sample && connectionQuery.isError) {
      return (
        <div className="flex items-center gap-3 text-sm" role="alert">
          <span className="text-destructive">
            {actionErrorMessage(connectionQuery.error) ??
              t("mail.autoArchive.loadFailed")}
          </span>
          <Button
            onClick={() => void connectionQuery.refetch()}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("mail.autoArchive.retry")}
          </Button>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground" role="status">
          {t("mail.autoArchive.connect")}
        </p>
        <Button asChild size="sm" variant="outline">
          <Link to={MAIL_ADD_ACCOUNTS_PATH}>
            {t("mail.workspace.connectGmail")}
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <section className="space-y-4">
      {accounts.length > 1 ? (
        <label className="grid max-w-sm gap-1.5 text-sm">
          <span>{t("mail.autoArchive.accountLabel")}</span>
          <Select onValueChange={setSelected} value={accountEmail}>
            <SelectTrigger aria-label={t("mail.autoArchive.accountLabel")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem
                  key={account.accountEmail}
                  value={account.accountEmail}
                >
                  {account.accountEmail}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      ) : null}
      <AccountAutoArchive
        accountEmail={accountEmail}
        key={accountEmail}
        sample={sample}
        t={t}
      />
    </section>
  );
}
