import { fail } from "@agent-native/core/action";

import { htmlToText } from "./gmail-draft-list.js";

const MAIL_SEND_REVIEW_MAX_CHARS = 2_000;

function mailSendReview(message: {
  from: string;
  to: readonly string[];
  cc: readonly string[];
  bcc: readonly string[];
  subject: string;
  body: string;
  attachments?: readonly { filename: string }[] | undefined;
}): string {
  const row = (label: string, values: readonly string[]) =>
    values.length ? [`${label}: ${values.join(", ")}`] : [];
  return [
    `From: ${message.from}`,
    ...row("To", message.to),
    ...row("Cc", message.cc),
    ...row("Bcc", message.bcc),
    `Subject: ${message.subject.trim() || "(no subject)"}`,
    ...row(
      "Attachments",
      (message.attachments ?? []).map((file) => file.filename || "unnamed"),
    ),
    "",
    message.body.trim() || "(no text)",
  ].join("\n");
}

type ReviewedMessage = Omit<
  Parameters<typeof mailSendReview>[0],
  "from" | "body"
> & {
  from?: string | undefined;
  bodyText: string;
  bodyHtml?: string | undefined;
};

export function mailMessageReview(
  accountEmail: string,
  message: ReviewedMessage,
): string | undefined {
  const review = mailSendReview({
    ...message,
    from: message.from ?? accountEmail,
    body:
      message.bodyHtml === undefined
        ? message.bodyText
        : htmlToText(message.bodyHtml),
  });
  return review.length > MAIL_SEND_REVIEW_MAX_CHARS ? undefined : review;
}

export function savedDraftReview(
  accountEmail: string,
  draft: ReviewedMessage,
): string {
  return (
    mailMessageReview(accountEmail, draft) ??
    fail(
      "This draft is too long to show in full for approval. Nothing was sent. Ask the user to open it in Mail, read it and send it there.",
      { errorCode: "gmail_draft_too_long_to_review", statusCode: 422 },
    )
  );
}
