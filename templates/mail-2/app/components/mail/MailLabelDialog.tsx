import { useT } from "@agent-native/core/client/i18n";
import { IconArrowsMove, IconCheck } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  actionErrorCode,
  actionErrorMessage,
} from "../../lib/mail-action-hooks";
import {
  readMailSettings,
  saveMailSetting,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Skeleton } from "../ui/skeleton";
import {
  movePickerDestinations,
  type MailLabelDialogMode,
  type MoveCurrentLabel,
  type MoveDestination,
  type MovePickerRow,
} from "./move-transition";
import type { InboxThreadItem } from "./types";

const SYSTEM_LABEL_NAMES = new Set([
  "chat",
  "chatter",
  "chats",
  "done",
  "draft",
  "drafts",
  "important",
  "inbox",
  "other",
  "reminders",
  "sent",
  "snoozed",
  "spam",
  "star",
  "starred",
  "todo",
  "trash",
  "unread",
]);

export function commonLabelIds(threads: InboxThreadItem[]): Set<string> {
  const [first, ...rest] = threads;
  if (!first) return new Set();
  return new Set(
    first.labels.filter((id) => rest.every((item) => item.labels.includes(id))),
  );
}

// Matches no typed query, so cmdk scores the footer 0 and sorts it after every
// label row: Enter applies the first matching label, never the footer.
const CREATE_LABEL_ROW_VALUE = "\u200b";

const MAX_LABEL_NAME_LENGTH = 225;

const UNKNOWN_CURRENT: MoveCurrentLabel = { role: "unknown", labelId: null };

export function MailLabelDialog({
  thread,
  onClose,
  error,
  labelsError,
  labelsErrorMessage,
  labelsLoading,
  labels,
  canEditMail,
  mutationPending,
  onChangeLabel,
  onCreateLabel,
  onCreateMoveLabel,
  mode = "label",
  onMoveTo,
  currentMoveLabel,
  scopeKey = "",
  openingScopeKey,
  bulkThreads,
}: {
  thread: InboxThreadItem | null;
  onClose: () => void;
  error: string;
  labelsError: boolean;
  labelsErrorMessage?: string | undefined;
  labelsLoading: boolean;
  labels: Array<{ id: string; name: string; type?: string }> | undefined;
  canEditMail: boolean;
  mutationPending: boolean;
  onChangeLabel: (id: string, name?: string) => void | Promise<void>;
  /** Creates the label and adds it to the thread; absent where labels cannot be created. */
  onCreateLabel?: (name: string) => void | Promise<void>;
  onCreateMoveLabel?: (name: string) => void | Promise<void>;
  mode?: MailLabelDialogMode;
  onMoveTo?: (destination: MoveDestination) => void | Promise<void>;
  currentMoveLabel?: MoveCurrentLabel;
  scopeKey?: string;
  openingScopeKey?: string | null;
  bulkThreads?: InboxThreadItem[] | null;
}) {
  const t = useT();
  const { labelsLastUsed } = useMailSettings();
  const [movePending, setMovePending] = useState(false);
  const [moveFailed, setMoveFailed] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [confirmName, setConfirmName] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const identity = `${scopeKey}\0${thread?.threadId ?? ""}\0${mode}`;
  const activeIdentity = useRef(identity);
  const activeAttempt = useRef<symbol | null>(null);
  const creatingRef = useRef(false);
  if (activeIdentity.current !== identity) {
    activeIdentity.current = identity;
    activeAttempt.current = null;
  }
  useEffect(() => {
    setMovePending(false);
    setMoveFailed(false);
    setQuery("");
    setConfirmName(null);
    setCreateError(null);
  }, [identity]);
  useEffect(
    () => () => {
      activeAttempt.current = null;
    },
    [],
  );
  const moveMode = mode === "move";
  const moveRows = moveMode
    ? movePickerDestinations(labels ?? [], currentMoveLabel ?? UNKNOWN_CURRENT)
    : [];
  const appliedIds = bulkThreads?.length
    ? commonLabelIds(bulkThreads)
    : new Set(thread?.labels ?? []);
  const hasAppliedUserLabel = (labels ?? []).some(
    (label) => label.type === "user" && appliedIds.has(label.id),
  );
  const recentLabels = labelsLastUsed[scopeKey] ?? {};
  const pickerLabels = (labels ?? [])
    .filter((label) => label.type === "user" || label.id === "STARRED")
    .sort(
      (a, b) =>
        Number(appliedIds.has(b.id)) - Number(appliedIds.has(a.id)) ||
        (recentLabels[b.id] ?? 0) - (recentLabels[a.id] ?? 0) ||
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  const selectLabel = async (label: { id: string; name: string }) => {
    const wasApplied = appliedIds.has(label.id);
    await onChangeLabel(label.id, label.name);
    if (wasApplied) return;
    const allRecentLabels = readMailSettings().labelsLastUsed;
    const scopedRecentLabels = {
      ...allRecentLabels[scopeKey],
      [label.id]: Date.now(),
    };
    const boundedRecentLabels = Object.fromEntries(
      Object.entries(scopedRecentLabels)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 50),
    );
    saveMailSetting("labelsLastUsed", {
      ...allRecentLabels,
      [scopeKey]: boundedRecentLabels,
    });
  };
  const typedName = query.trim();
  const showCreate =
    Boolean(moveMode ? onCreateMoveLabel : onCreateLabel) &&
    canEditMail &&
    typedName !== "" &&
    typedName.length <= MAX_LABEL_NAME_LENGTH &&
    !SYSTEM_LABEL_NAMES.has(typedName.toLowerCase()) &&
    !(labels ?? []).some(
      (label) => label.name.toLowerCase() === typedName.toLowerCase(),
    );
  const createLabel = async (name: string) => {
    const create = moveMode ? onCreateMoveLabel : onCreateLabel;
    if (!create || creatingRef.current) return;
    creatingRef.current = true;
    setCreateError(null);
    try {
      await create(name);
      setConfirmName(null);
      if (moveMode && activeIdentity.current === identity) onClose();
    } catch (error) {
      if (activeIdentity.current !== identity) return;
      setCreateError(
        actionErrorCode(error) === "gmail_reconnect_required"
          ? t("mail.workspace.gmailNeedsReconnect")
          : actionErrorMessage(error, t("mail.thread.createLabelFailed")),
      );
    } finally {
      creatingRef.current = false;
    }
  };
  const rowDisabled = !canEditMail || mutationPending || movePending;
  const selectMove = async (row: MovePickerRow) => {
    if (!onMoveTo || activeAttempt.current || rowDisabled) return;
    const attempt = Symbol();
    activeAttempt.current = attempt;
    const isCurrent = () =>
      activeIdentity.current === identity && activeAttempt.current === attempt;
    setMovePending(true);
    setMoveFailed(false);
    try {
      await onMoveTo(row.destination);
      if (isCurrent()) onClose();
    } catch {
      if (isCurrent()) setMoveFailed(true);
      // Keep the dialog open so the failed move stays retryable; the surface
      // error is supplied through the existing `error` prop.
    } finally {
      if (isCurrent()) {
        activeAttempt.current = null;
        setMovePending(false);
      }
    }
  };
  if (
    !thread ||
    (moveMode && openingScopeKey !== undefined && openingScopeKey !== scopeKey)
  )
    return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={
          moveMode
            ? "mail-label-dialog-content mail-move-dialog-content"
            : "mail-label-dialog-content"
        }
        {...(moveMode
          ? {
              hideClose: true,
              overlayClassName: "mail-move-dialog-overlay",
              motion: "instant" as const,
            }
          : {})}
      >
        {moveMode ? (
          <div className="mail-move-dialog-header">
            <IconArrowsMove
              aria-hidden="true"
              className="mail-move-dialog-icon"
            />
            <DialogTitle className="mail-move-dialog-title">
              {t("mail.thread.moveToPrompt")}
            </DialogTitle>
          </div>
        ) : (
          <DialogTitle>
            {t(
              hasAppliedUserLabel
                ? "mail.thread.labelPromptAddOrRemove"
                : "mail.thread.labelPromptAdd",
            )}
          </DialogTitle>
        )}
        {error || (moveMode && moveFailed) ? (
          <p className="text-sm text-destructive" role="alert">
            {error || t("mail.thread.moveError")}
          </p>
        ) : null}
        {labelsError ? (
          <p className="text-sm text-destructive" role="alert">
            {labelsErrorMessage || t("mail.compose.gmailActionError")}
          </p>
        ) : null}
        <Command>
          <CommandInput
            ref={searchInput}
            aria-label={moveMode ? t("mail.thread.moveToPrompt") : undefined}
            placeholder={
              moveMode
                ? ""
                : hasAppliedUserLabel
                  ? t("mail.thread.labelPromptAddOrRemove")
                  : t("mail.thread.labelPromptAdd")
            }
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>
              {labelsLoading ? (
                <div role="status" className="space-y-2 px-3 py-2">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-32" />
                  <span className="sr-only">
                    {t("mail.thread.loadingLabels")}
                  </span>
                </div>
              ) : (
                <>
                  {t("mail.thread.noLabelsAvailable")}
                  {!moveMode && query.trim() && !showCreate ? (
                    <div className="mt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setQuery("");
                          searchInput.current?.focus();
                        }}
                      >
                        {t("mail.workspace.clearSearch")}
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </CommandEmpty>
            <CommandGroup>
              {moveMode
                ? moveRows.map((row) => (
                    <CommandItem
                      key={row.labelId ?? row.role}
                      value={row.name}
                      disabled={rowDisabled}
                      onSelect={() => void selectMove(row)}
                    >
                      <span>{row.name}</span>
                      {row.keyHint ? (
                        <span
                          aria-hidden="true"
                          data-move-key-hint={row.keyHint}
                          className="mail-command-shortcut mail-move-key-hint"
                        >
                          {row.keyHint}
                        </span>
                      ) : (
                        <IconCheck
                          aria-hidden="true"
                          className={
                            row.inUse
                              ? "ml-auto opacity-100"
                              : "ml-auto opacity-0"
                          }
                          size={16}
                        />
                      )}
                    </CommandItem>
                  ))
                : pickerLabels.map((label) => (
                    <CommandItem
                      key={label.id}
                      value={label.name}
                      disabled={!canEditMail || mutationPending}
                      onSelect={() => void selectLabel(label)}
                    >
                      <IconCheck
                        aria-hidden="true"
                        className={
                          appliedIds.has(label.id) ? "opacity-100" : "opacity-0"
                        }
                        size={16}
                      />
                      <span>{label.name}</span>
                    </CommandItem>
                  ))}
            </CommandGroup>
            {showCreate ? (
              <CommandGroup forceMount>
                <CommandItem
                  forceMount
                  value={CREATE_LABEL_ROW_VALUE}
                  onSelect={() => setConfirmName(typedName)}
                >
                  {t("mail.thread.createLabelFooter", { name: typedName })}
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </DialogContent>
      {confirmName !== null ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirmName(null);
          }}
        >
          <DialogContent>
            <DialogTitle>{t("mail.thread.createLabelTitle")}</DialogTitle>
            <p>{t("mail.thread.createLabelPrompt", { name: confirmName })}</p>
            {createError ? (
              <p className="text-sm text-destructive" role="alert">
                {createError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmName(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={mutationPending}
                onClick={() => confirmName && void createLabel(confirmName)}
              >
                {t("mail.thread.createLabelConfirm")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </Dialog>
  );
}
