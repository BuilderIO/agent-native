import { useT } from "@agent-native/core/client/i18n";

import {
  getLocalNotificationFixture,
  type LocalNotificationPlatform,
} from "./local-notification-reply-state";
import { LocalNotificationQuickReplyDialog } from "./LocalNotificationQuickReplyDialog";
import { SnippetMetricsDialog } from "./SnippetMetricsDialog";

export function MailSampleDialogs({
  sampleMode,
  snippetMetricsOpen,
  setSnippetMetricsOpen,
  localNotificationQuickReplyOpen,
  localNotificationPlatform,
  updateParams,
}: {
  sampleMode: boolean;
  snippetMetricsOpen: boolean;
  setSnippetMetricsOpen: (open: boolean) => void;
  localNotificationQuickReplyOpen: boolean;
  localNotificationPlatform: LocalNotificationPlatform;
  updateParams: (updates: Record<string, string | null>) => void;
}) {
  const t = useT();
  return (
    <>
      {sampleMode ? (
        <SnippetMetricsDialog
          open={snippetMetricsOpen}
          onOpenChange={setSnippetMetricsOpen}
          labels={{
            title: t("mail.workspace.snippetMetricsTitle"),
            snippet: t("mail.workspace.snippetMetricsSnippet"),
            privateSnippet: t("mail.workspace.snippetMetricsPrivate"),
            teamSnippet: t("mail.workspace.snippetMetricsTeam"),
            uses: t("mail.workspace.snippetMetricsUses"),
            opens: t("mail.workspace.snippetMetricsOpens"),
            openRate: t("mail.workspace.snippetMetricsOpenRate"),
            replies: t("mail.workspace.snippetMetricsReplies"),
            replyRate: t("mail.workspace.snippetMetricsReplyRate"),
          }}
        />
      ) : null}
      {localNotificationQuickReplyOpen ? (
        <LocalNotificationQuickReplyDialog
          fixture={getLocalNotificationFixture(localNotificationPlatform)}
          labels={{
            title: t("mail.workspace.localQuickReplyTitle"),
            notification: t("mail.workspace.localQuickReplyNotification"),
            sender: t("mail.workspace.localQuickReplySender"),
            quickReplyAll: t("mail.workspace.localQuickReplyTitle"),
            saveLocally: t("mail.workspace.localQuickReplySaveLocally"),
            replySaved: t("mail.workspace.localQuickReplySaved"),
            undoWindow: (seconds) =>
              t("mail.workspace.localQuickReplyUndoWindow", {
                seconds: String(seconds),
              }),
            localOnly: t("mail.workspace.localQuickReplyLocalOnly"),
            recipients: t("mail.workspace.localQuickReplyRecipients"),
            to: t("mail.compose.to"),
            cc: t("mail.compose.cc"),
            body: t("mail.compose.messageBody"),
            undo: t("mail.compose.undo"),
          }}
          onOpenChange={(open) => {
            if (!open) updateParams({ notification: null, platform: null });
          }}
          open
        />
      ) : null}
    </>
  );
}
