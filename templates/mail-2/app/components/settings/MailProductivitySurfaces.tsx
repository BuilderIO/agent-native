import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowLeft } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";

import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { useActionQuery } from "../../lib/mail-action-hooks";
import type { LocalMailSnippet } from "../mail/LocalCompose";
import { getThreadReminderOptions } from "../mail/thread-reminder-options";
import type { InboxThreadItem } from "../mail/types";
import type {
  ReminderReplyRule,
  ReminderScheduleInput,
} from "../reminders/reminder-lifecycle";
import {
  applyReminderTime,
  formatReminderDateLabel,
} from "../reminders/reminder-query";
import { isSomedayReminderAt } from "../reminders/reminder-sentinel";
import {
  ReminderList,
  type PendingReminderItem,
} from "../reminders/ReminderList";
import {
  ReminderPicker,
  type ReminderPickerOption,
} from "../reminders/ReminderPicker";
import {
  SnippetLibrary,
  type MailSnippet,
  type SnippetDraft,
} from "../snippets/SnippetLibrary";
import { Button } from "../ui/button";
import { saveMailSetting, useMailSettings } from "./MailSettingsPages";
import { MailSignaturePreferences } from "./MailSignaturePreferences";

type ProductivityView = "reminders" | "signatures" | "snippets" | null;

interface ReminderWithRule extends PendingReminderItem {
  replyRule: ReminderReplyRule;
}

export function MailProductivitySurfaces({
  view,
  threads,
  reminderTarget,
  onReminderTargetHandled,
  onScheduleReminder,
  onClearReminder,
  readOnlyReminderPicker = false,
  onClose,
  onOpenThread,
  onInsertSnippet,
  snippets,
  onSaveSnippet,
  onRemoveSnippet,
  includeSignatureOnReplies,
  onIncludeSignatureOnRepliesChange,
}: {
  view: ProductivityView;
  threads: readonly InboxThreadItem[];
  reminderTarget: Pick<
    InboxThreadItem,
    "threadId" | "from" | "subject" | "reminderAt"
  > | null;
  onReminderTargetHandled: () => void;
  onScheduleReminder?: (
    threadId: string,
    schedule: ReminderScheduleInput,
  ) => void;
  onClearReminder?: (threadId: string) => void;
  readOnlyReminderPicker?: boolean;
  onClose: () => void;
  onOpenThread: (threadId: string) => void;
  onInsertSnippet: (snippet: LocalMailSnippet) => void;
  snippets: readonly MailSnippet[];
  onSaveSnippet: (draft: SnippetDraft) => void;
  onRemoveSnippet: (snippetId: string) => void;
  includeSignatureOnReplies: boolean;
  onIncludeSignatureOnRepliesChange: (include: boolean) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const {
    includeProductFooter,
    lastReminder,
    reminderDays,
    reminderReplyRule,
    reminderTime,
    reminderWeekdaysOnly,
  } = useMailSettings();
  const [reminderOverrides, setReminderOverrides] = useState<
    Map<string, ReminderWithRule | null>
  >(() => new Map());
  const [editingReminder, setEditingReminder] =
    useState<ReminderWithRule | null>(null);
  const [dismissedReminderTargetId, setDismissedReminderTargetId] = useState<
    string | null
  >(null);
  const connectionQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    {},
  );
  const connectedAccountEmails = (connectionQuery.data?.accounts ?? [])
    .filter((account) => account.status === "connected")
    .map((account) => account.accountEmail);
  const reminderTargetId = reminderTarget?.threadId ?? null;
  useEffect(() => {
    setDismissedReminderTargetId(null);
  }, [reminderTargetId]);
  const reminders = useMemo(() => {
    const byThreadId = new Map<string, ReminderWithRule>(
      threads.flatMap((thread) =>
        thread.reminderAt
          ? [
              [
                thread.threadId,
                {
                  id: `sample-reminder-${thread.threadId}`,
                  threadId: thread.threadId,
                  sender: thread.from,
                  subject: thread.subject,
                  scheduledAt: thread.reminderAt,
                  keepUntilRemoved: isSomedayReminderAt(thread.reminderAt),
                  replyRule: "if-no-reply" as const,
                },
              ] as const,
            ]
          : [],
      ),
    );
    for (const [threadId, reminder] of reminderOverrides) {
      if (reminder) byThreadId.set(threadId, reminder);
      else byThreadId.delete(threadId);
    }
    return [...byThreadId.values()];
  }, [reminderOverrides, threads]);

  const activeReminder =
    editingReminder ??
    (dismissedReminderTargetId === reminderTargetId ? null : reminderTarget);
  const readOnlyPickerActive =
    readOnlyReminderPicker && !editingReminder && Boolean(reminderTarget);
  const reminderOptions = getThreadReminderOptions(locale, new Date(), {
    tomorrow: t("mail.compose.remindTomorrow"),
    nextWeek: t("mail.thread.remindNextWeek").toLocaleLowerCase(locale),
    thisWeekend: t("mail.compose.remindThisWeekend"),
    nextWeekend: t("mail.compose.remindNextWeekend"),
    someday: t("mail.compose.remindSomeday"),
    somedayDate: t("mail.compose.remindSomedayDate"),
  });
  const lastUsedReminder = useMemo(() => {
    if (!lastReminder?.scheduledAt) return null;
    const scheduledAt = new Date(lastReminder.scheduledAt);
    if (
      !Number.isFinite(scheduledAt.getTime()) ||
      scheduledAt.getTime() <= Date.now()
    ) {
      return null;
    }
    const alreadySuggested = reminderOptions.some((option) => {
      if (!option.reminderAt) return false;
      const configuredTime = applyReminderTime(
        new Date(option.reminderAt),
        reminderTime,
      );
      return configuredTime.getTime() === scheduledAt.getTime();
    });
    if (alreadySuggested) return null;
    return {
      id: "last-used-reminder",
      label: `${t("settings.mcpConnect.lastUsed")}: ${lastReminder.label}`,
      date: formatReminderDateLabel(scheduledAt, locale),
      reminderAt: lastReminder.scheduledAt,
      preserveReminderTime: true,
    } satisfies ReminderPickerOption;
  }, [lastReminder, locale, reminderOptions, reminderTime, t]);

  function scheduleReminder(
    schedule: ReminderScheduleInput,
    selectedOption: ReminderPickerOption,
  ) {
    const target = activeReminder;
    if (!target) return;
    if (readOnlyPickerActive) {
      setDismissedReminderTargetId(target.threadId);
      return;
    }

    const existing = reminders.find(
      (reminder) => reminder.threadId === target.threadId,
    );
    const reminder: ReminderWithRule = {
      id: existing?.id ?? `sample-reminder-${target.threadId}`,
      threadId: target.threadId,
      sender: "from" in target ? target.from : target.sender,
      subject: target.subject,
      scheduledAt: schedule.scheduledAt,
      keepUntilRemoved: schedule.keepUntilRemoved,
      replyRule: schedule.replyRule,
    };
    onScheduleReminder?.(target.threadId, schedule);
    setReminderOverrides((current) =>
      new Map(current).set(target.threadId, reminder),
    );
    saveMailSetting("lastReminder", {
      label:
        selectedOption.id === "last-used-reminder"
          ? (lastReminder?.label ?? selectedOption.label)
          : selectedOption.label,
      scheduledAt: schedule.scheduledAt,
      keepUntilRemoved: schedule.keepUntilRemoved,
      replyRule: schedule.replyRule,
    });
    setEditingReminder(null);
    onReminderTargetHandled();
  }

  function clearReminder() {
    const target = activeReminder;
    if (!target) return;
    if (readOnlyPickerActive) {
      setDismissedReminderTargetId(target.threadId);
      return;
    }
    onClearReminder?.(target.threadId);
    setReminderOverrides((current) =>
      new Map(current).set(target.threadId, null),
    );
    setEditingReminder(null);
    onReminderTargetHandled();
  }

  return (
    <>
      {view ? (
        <section className="min-w-0 flex-1 overflow-y-auto bg-background px-8 py-6">
          <div className="mx-auto w-full max-w-5xl">
            <Button
              className="mb-5 gap-1.5 px-2"
              onClick={onClose}
              type="button"
              variant="ghost"
            >
              <IconArrowLeft aria-hidden="true" className="size-4" />
              {t("mail.context.back")}
            </Button>
            {view === "reminders" ? (
              <ReminderList
                locale={locale}
                labels={{
                  title: t("mail.workspace.reminderLibrary.title"),
                  empty: t("mail.workspace.reminderLibrary.empty"),
                  someday: t("mail.compose.remindSomeday"),
                  open: t("mail.thread.openConversation"),
                  changeTime: t("mail.workspace.reminderLibrary.changeTime"),
                  remove: t("mail.workspace.reminderLibrary.remove"),
                }}
                onChangeTime={(reminder) => {
                  const existing = reminders.find(
                    ({ id }) => id === reminder.id,
                  );
                  setEditingReminder({
                    ...reminder,
                    replyRule: existing?.replyRule ?? "if-no-reply",
                  });
                }}
                onOpenThread={onOpenThread}
                onRemove={(reminderId) => {
                  const reminder = reminders.find(
                    ({ id }) => id === reminderId,
                  );
                  if (reminder) onClearReminder?.(reminder.threadId);
                  if (reminder) {
                    setReminderOverrides((current) =>
                      new Map(current).set(reminder.threadId, null),
                    );
                  }
                }}
                reminders={reminders}
              />
            ) : view === "snippets" ? (
              <SnippetLibrary
                labels={{
                  title: t("mail.workspace.snippetLibrary.title"),
                  search: t("mail.workspace.snippetLibrary.search"),
                  create: t("mail.workspace.snippetLibrary.create"),
                  empty: t("mail.workspace.snippetLibrary.empty"),
                  noMatches: t("mail.workspace.snippetLibrary.noMatches"),
                  name: t("mail.workspace.snippetLibrary.name"),
                  body: t("mail.workspace.snippetLibrary.body"),
                  save: t("mail.workspace.snippetLibrary.save"),
                  cancel: t("common.cancel"),
                  edit: t("mail.workspace.snippetLibrary.edit"),
                  insert: t("mail.workspace.snippetLibrary.insert"),
                  remove: t("mail.workspace.snippetLibrary.remove"),
                  removeTitle: t("mail.workspace.snippetLibrary.removeTitle"),
                  removePrompt: t("mail.workspace.snippetLibrary.removePrompt"),
                  invalid: t("mail.workspace.snippetLibrary.invalid"),
                  saveFailed: t("mail.workspace.snippetLibrary.saveFailed"),
                  libraryFull: t("mail.workspace.snippetLibrary.limitReached"),
                  removeFailed: t("mail.workspace.snippetLibrary.removeFailed"),
                  unsaved: {
                    title: t("mail.workspace.snippetSurface.unsavedTitle"),
                    description: t(
                      "mail.workspace.snippetSurface.unsavedPrompt",
                    ),
                    save: t("mail-settings.snippets.save"),
                    dontSave: t("mail.workspace.snippetSurface.unsavedDiscard"),
                  },
                }}
                onInsert={onInsertSnippet}
                onRemove={onRemoveSnippet}
                onSave={onSaveSnippet}
                snippets={snippets}
              />
            ) : (
              <MailSignaturePreferences
                accountEmail={connectedAccountEmails[0] ?? ""}
                includeOnReplies={includeSignatureOnReplies}
                includeProductFooter={includeProductFooter}
                labels={{
                  title: t("mail.workspace.signaturePreferences.title"),
                  signatureFor: t(
                    "mail.workspace.signaturePreferences.signatureFor",
                  ),
                  preview: t("mail.workspace.signaturePreferences.preview"),
                  editSignaturePrefix: t(
                    "mail.workspace.signaturePreferences.editSignaturePrefix",
                  ),
                  addSignaturePrefix: t(
                    "mail.workspace.signaturePreferences.addSignaturePrefix",
                  ),
                  gmailSettings: t(
                    "mail.workspace.signaturePreferences.gmailSettings",
                  ),
                  connectGmail: t("mail.workspace.connectGmail"),
                  reloadSuffix: t(
                    "mail.workspace.signaturePreferences.reloadSuffix",
                  ),
                  loadFailed: t(
                    "mail.workspace.signaturePreferences.loadFailed",
                  ),
                  tryAgain: t("mail.workspace.signaturePreferences.tryAgain"),
                  includeOnReplies: t(
                    "mail.workspace.signaturePreferences.includeOnReplies",
                  ),
                  includeProductFooter: t(
                    "mail.workspace.signaturePreferences.includeProductFooter",
                  ),
                  includeProductFooterDescription: t(
                    "mail.workspace.signaturePreferences.includeProductFooterDescription",
                  ),
                  close: t("mail.accounts.close"),
                }}
                onIncludeOnRepliesChange={onIncludeSignatureOnRepliesChange}
                onIncludeProductFooterChange={(include) =>
                  saveMailSetting("includeProductFooter", include)
                }
              />
            )}
          </div>
        </section>
      ) : null}
      <ReminderPicker
        defaultReminderDays={reminderDays}
        defaultReminderTime={reminderTime}
        defaultReminderWeekdaysOnly={reminderWeekdaysOnly}
        initialReplyRule={
          editingReminder?.replyRule ??
          (lastUsedReminder ? lastReminder?.replyRule : undefined) ??
          reminderReplyRule
        }
        labels={{
          title: t("mail.compose.remindMe"),
          hint: t("mail.compose.sendLaterHint"),
          ifNoReply: t("mail.compose.remindIfNoReply"),
          regardless: t("mail.workspace.reminderLibrary.regardless"),
          noResults: t("mail.workspace.reminderLibrary.noResults"),
          actionFailed: t("mail.workspace.reminderLibrary.actionFailed"),
          somedayDate: t("mail.compose.remindSomedayDate"),
          clear:
            reminders.some(
              (reminder) => reminder.threadId === activeReminder?.threadId,
            ) || Boolean(reminderTarget?.reminderAt)
              ? t("mail.thread.clearReminder")
              : undefined,
        }}
        onReplyRuleChange={
          readOnlyPickerActive
            ? undefined
            : (rule) => saveMailSetting("reminderReplyRule", rule)
        }
        onClear={clearReminder}
        onOpenChange={(open) => {
          if (!open) {
            setEditingReminder(null);
            if (readOnlyPickerActive && reminderTarget) {
              setDismissedReminderTargetId(reminderTarget.threadId);
            }
            onReminderTargetHandled();
          }
        }}
        onSelect={scheduleReminder}
        open={Boolean(activeReminder)}
        readOnly={readOnlyPickerActive}
        options={
          lastUsedReminder
            ? [lastUsedReminder, ...reminderOptions]
            : reminderOptions
        }
      />
    </>
  );
}
