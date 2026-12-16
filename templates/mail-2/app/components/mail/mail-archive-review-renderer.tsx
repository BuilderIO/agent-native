import { useT } from "@agent-native/core/client/i18n";
import {
  registerActionChatRenderer,
  type ToolRendererProps,
} from "@agent-native/toolkit/app/chat";

import { archiveReviewSchema } from "../../../shared/mail-pending-change";
import { useActionQuery } from "../../lib/mail-action-hooks";

function MailArchiveReview({ id, total }: { id: string; total: number }) {
  const t = useT();
  const { data, isError } = useActionQuery(
    "list-mail-pending-changes",
    { archiveId: id },
    { uiOnly: true },
  );
  const status = data?.archiveStatus;
  let text;
  switch (status) {
    case "pending":
      text = t("mail.autoArchive.archiveReviewPending", { total });
      break;
    case "processing":
    case "queued":
      text = t("mail.autoArchive.archiveReviewQueued");
      break;
    case "archived":
      text = t("mail.autoArchive.archiveReviewArchived", { total });
      break;
    case "declined":
      text = t("mail.autoArchive.archiveReviewDeclined");
      break;
    case "failed":
      text = t("mail.autoArchive.archiveReviewFailed");
      break;
    case "expired":
      text = t("mail.autoArchive.archiveReviewExpired");
      break;
    default:
      if (isError) text = t("mail.autoArchive.saveFailed");
  }
  return text ? (
    <p role="status" className="text-sm text-foreground">
      {text}
    </p>
  ) : null;
}

function MailArchiveReviewResult({ context }: ToolRendererProps) {
  const review = archiveReviewSchema.safeParse(context.resultJson);
  return review.success ? <MailArchiveReview {...review.data} /> : null;
}

registerActionChatRenderer({
  id: "mail-2.archive-review",
  renderer: "mail-2.archive-review",
  Component: MailArchiveReviewResult,
});
