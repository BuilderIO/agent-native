import { actionErrorCode } from "@agent-native/core/client/hooks";

/**
 * The line shown under the inbox load failure. Provider codes (gmail_*) are
 * internal, so only `gmail_paused`, which InboxList reads as a state, survives.
 */
export function inboxLoadErrorDetail(error: unknown): string | null {
  const code = actionErrorCode(error);
  if (code === "mail_sync_leader_failed") return null;
  if (code === "invalid_input" || code === "request_failed") return null;
  if (code === "gmail_paused") return code;
  if (code?.startsWith("gmail_")) return null;
  if (code) return code;
  return error instanceof Error ? error.message.slice(0, 160) : null;
}
