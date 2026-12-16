import { mailAiArtifactsToPlainText } from "./mail-ai-artifacts.js";
import { isAllowedMailRecipient } from "./mail-recipient-policy.js";

export const MAIL_DRAFT_SUGGESTION_RENDERER = "mail.draft-suggestion";

export interface MailDraftSuggestion {
  threadId: string;
  to: string;
  subject: string;
  bodyText: string;
}

export function isMailDraftSuggestionInsertable(
  suggestion: MailDraftSuggestion,
  selectedThreadId: string | null | undefined,
): boolean {
  return (
    suggestion.threadId === selectedThreadId &&
    isAllowedMailRecipient(suggestion.to)
  );
}

export function normalizeMailDraftSuggestion(
  value: unknown,
): MailDraftSuggestion | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  if (
    typeof result.threadId !== "string" ||
    !result.threadId.trim() ||
    result.threadId.length > 200 ||
    typeof result.to !== "string" ||
    !isAllowedMailRecipient(result.to) ||
    typeof result.subject !== "string" ||
    result.subject.length > 998 ||
    typeof result.bodyText !== "string"
  ) {
    return null;
  }

  // Drop transient inline-AI artifacts before the body is shown or inserted.
  // The editor emits HTML but this body is plain text, so flatten an
  // artifact-bearing fragment instead of leaking tags and entities into the
  // card or the composer; a body that was only artifacts is no longer
  // insertable content.
  const bodyText = mailAiArtifactsToPlainText(result.bodyText);
  if (!bodyText.trim() || bodyText.length > 50_000) {
    return null;
  }

  return {
    threadId: result.threadId.trim(),
    to: result.to.trim().toLowerCase(),
    subject: result.subject,
    bodyText,
  };
}
