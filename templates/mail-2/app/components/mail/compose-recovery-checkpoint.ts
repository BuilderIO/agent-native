import type { useMailComposeRecovery } from "../../hooks/use-mail-compose-recovery";
import type { PendingDraftCreate } from "../../lib/draft-create-reconcile";

type Details = Parameters<typeof useMailComposeRecovery>[0]["details"];

export function composeRecoveryCheckpoint(
  details: Details,
  pendingCreate: PendingDraftCreate,
  recipients: { cc: string[]; bcc: string[] },
  attachments: File[],
  threading: Details["threading"],
): Details {
  return {
    ...details,
    cc: recipients.cc,
    bcc: recipients.bcc,
    attachments,
    pendingRecipients: { to: "", cc: "", bcc: "" },
    pendingCreate,
    threading: threading ?? details.threading,
  };
}
