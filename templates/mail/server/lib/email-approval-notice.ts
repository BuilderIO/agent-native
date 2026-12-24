import type { ActionApprovalNoticeContext } from "@agent-native/core/action";

export interface EmailForApproval {
  subject: string;
  from?: string | null;
  to?: string | null;
  cc?: string | null;
  bcc?: string | null;
}

// A notice may hold 2,000 characters; the rest is room for the heading and
// the count of emails left out.
const MAX_EMAILS_LENGTH = 1_800;

/**
 * Whether this approval may show what an email says. An A2A approval page
 * reads the notice when its owner opens it and keeps nothing. Over MCP the
 * notice is stored and sent to the client, so it stays without one there.
 */
export function mayShowEmail(ctx: ActionApprovalNoticeContext): boolean {
  return ctx.networkProtocol === "a2a";
}

/** One line of plain text, so an email can't add lines of its own. */
function oneLine(value: string, maxLength: number, cutNote = "…"): string {
  const text = value
    .replace(
      /[\s\u2800\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]+/gu,
      " ",
    )
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).replace(/[\uD800-\uDBFF]$/, "")}${cutNote}`;
}

function recipients(label: string, value: string | null | undefined): string[] {
  const text = oneLine(value ?? "", 300, "… (list cut here)");
  return text ? [`${label}: ${text}`] : [];
}

function describeEmail(email: EmailForApproval): string {
  return [
    `Subject: ${oneLine(email.subject, 150) || "(none)"}`,
    ...(email.from ? [`From: ${oneLine(email.from, 300)}`] : []),
    ...recipients("To", email.to),
    ...recipients("Cc", email.cc),
    ...recipients("Bcc", email.bcc),
  ].join("\n");
}

/** The heading, then each email's subject and people, as far as they fit. */
export function emailApprovalNotice(
  heading: string,
  emails: EmailForApproval[],
): string {
  const shown: string[] = [];
  let length = 0;
  for (const email of emails) {
    const text = describeEmail(email);
    length += text.length + 2;
    if (shown.length > 0 && length > MAX_EMAILS_LENGTH) break;
    shown.push(text);
  }
  const left = emails.length - shown.length;
  return [
    heading,
    ...shown,
    ...(left > 0 ? [`And ${left} more, not shown here.`] : []),
  ].join("\n\n");
}

export const EMAIL_NOT_READABLE =
  "This email couldn't be read, so its subject and recipients can't be shown.";
