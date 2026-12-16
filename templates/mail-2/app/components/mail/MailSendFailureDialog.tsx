import { useT } from "@agent-native/core/client/i18n";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import type {
  SendFailureAlert,
  SendFailureAlertBody,
} from "./send-failure-alert";

function AlertBody({
  body,
  t,
}: {
  body: SendFailureAlertBody;
  t: ReturnType<typeof useT>;
}) {
  if (body.kind === "dlp") {
    return (
      <span>
        {t("mail.compose.sendFailureDlpBefore")}
        <a
          href="https://support.google.com/a/answer/6280516"
          rel="noreferrer"
          target="_blank"
        >
          {t("mail.compose.sendFailureDlpLink")}
        </a>
        {t("mail.compose.sendFailureDlpAfter")}
        <br />
        {t("mail.compose.sendFailureDlpSecond")}
      </span>
    );
  }
  return (
    <span className="whitespace-pre-line">{t(body.key, body.values)}</span>
  );
}

/**
 * The "Sorry!" alert shown when sending fails. It is rendered next to the compose region, opens
 * with the reason body and closes through a single action. The caller decides what the action does
 * (return to the draft, dismiss, or both).
 */
export function MailSendFailureDialog({
  alert,
  onAction,
}: {
  alert: SendFailureAlert | null;
  onAction: (alert: SendFailureAlert) => void;
}) {
  const t = useT();
  if (!alert) return null;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        // The single action is an AlertDialogAction, i.e. Radix's DialogClose:
        // its click closes the dialog, which is the only path that dismisses
        // here. Calling the action from onClick as well invoked the caller
        // twice, so dismissal is consolidated onto this open-change path.
        if (!open) onAction(alert);
      }}
    >
      <AlertDialogContent
        data-mail-send-failure-dialog
        onCloseAutoFocus={(event) => {
          // Radix restores focus after the content unmounts; the See Message
          // action instead returns to the draft. Preventing the default skips
          // that restore, so the composer focus can take effect.
          if (alert.focusCompose) {
            event.preventDefault();
            document
              .querySelector<HTMLElement>('[data-composer-field="body"]')
              ?.focus();
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t(alert.titleKey)}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>
              <AlertBody body={alert.body} t={t} />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction>{t(alert.actionKey)}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
