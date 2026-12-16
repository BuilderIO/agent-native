import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../ui/button";
import { MailNotification } from "./MailNotification";

export function MailSendStatusNotice({
  composeOpen,
  dismissed,
  failed,
  sending,
  pending,
  retrying,
  composeNotice,
  onDismiss,
  onSeeMessage,
}: {
  composeOpen: boolean;
  dismissed: boolean;
  failed: boolean;
  sending: boolean;
  pending: boolean;
  retrying: boolean;
  composeNotice: string;
  onDismiss: () => void;
  onSeeMessage: () => void;
}) {
  const t = useT();
  // Once the attempt has settled the workspace notice owns composeNotice; a
  // second notice with the same text would take the shared slot and release
  // it empty when the sending flag drops.
  const settledNotice = !pending && composeNotice !== "";
  if (composeOpen || dismissed || failed || settledNotice) return null;
  if (!(sending || pending)) return null;
  return (
    <MailNotification
      message={
        composeNotice ||
        t(
          retrying
            ? "mail.compose.stillSendingMessage"
            : "mail.compose.sendingMessage",
        )
      }
      onDismiss={onDismiss}
      action={
        <Button variant="ghost" type="button" onClick={onSeeMessage}>
          {t("mail.compose.sendFailureSeeMessage")}
        </Button>
      }
    />
  );
}
