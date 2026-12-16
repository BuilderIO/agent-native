export type MailAutomation = "automated" | "personal" | "unclassified";

const AUTOMATED_CATEGORIES = new Set([
  "CATEGORY_PROMOTIONS",
  "CATEGORY_SOCIAL",
  "CATEGORY_UPDATES",
  "CATEGORY_FORUMS",
]);
const AUTOMATED_SENDER =
  /^(no-?reply|do-?not-?reply|donotreply|notifications?|notify|alerts?|mailer(-daemon)?|bounces?|postmaster|newsletter|digest|reminders?|calendar-notification|drive-shares-noreply)(?:[+.\-_]|$)/i;

export function hasAutomatedEvidence(input: {
  fromEmail?: string | null | undefined;
  automatedHeaders?: boolean | undefined;
}): boolean {
  return Boolean(
    input.automatedHeaders ||
    AUTOMATED_SENDER.test((input.fromEmail ?? "").split("@")[0] ?? ""),
  );
}

export function classifyMailAutomation(input: {
  labelIds: readonly string[];
  fromEmail?: string | null | undefined;
  selfAddressed?: boolean | undefined;
  automatedHeaders?: boolean | undefined;
}): MailAutomation {
  if (input.labelIds.includes("CATEGORY_PERSONAL")) return "personal";
  if (hasAutomatedEvidence(input)) return "automated";
  if (input.labelIds.includes("CATEGORY_SOCIAL")) return "automated";
  if (input.selfAddressed) return "personal";
  if (input.labelIds.some((label) => AUTOMATED_CATEGORIES.has(label)))
    return "automated";
  return "unclassified";
}
