import { MAILBOX_WRITE_ACTIONS } from "./sync-invalidation";

export const MAIL_INBOX_PUSH_EVENT = "mail:inbox-push";
export const MAIL_AGENT_MUTATION_EVENT = "mail:agent-mutation";
export const MAIL_PREFERENCES_CHANGED_EVENT =
  "mail:account-preferences-changed";
export const MAIL_DRAFT_SHARING_CHANGED_EVENT = "mail:draft-sharing-changed";

const DRAFT_SHARING_APP_STATE_PREFIX = "mail-2:draft-sharing:";

/** Forward only mailbox notifications from the authenticated sync stream. */
export function forwardMailInboxPushEvent(event: unknown): void {
  if (!event || typeof event !== "object" || typeof window === "undefined")
    return;
  const value = event as Record<string, unknown>;
  if (
    value.source !== "mail-inbox-push" ||
    value.type !== "change" ||
    typeof value.accountEmail !== "string" ||
    typeof value.key !== "string"
  )
    return;
  const accountEmail = value.accountEmail.trim().toLowerCase();
  if (!accountEmail || value.key !== accountEmail) return;
  window.dispatchEvent(
    new CustomEvent(MAIL_INBOX_PUSH_EVENT, { detail: { accountEmail } }),
  );
}

export function forwardMailAgentMutationEvent(event: unknown): void {
  if (!event || typeof event !== "object" || typeof window === "undefined")
    return;
  const value = event as Record<string, unknown>;
  if (
    value.source !== "action" ||
    value.type !== "change" ||
    typeof value.key !== "string" ||
    !MAILBOX_WRITE_ACTIONS.has(value.key)
  )
    return;
  window.dispatchEvent(
    new CustomEvent(MAIL_AGENT_MUTATION_EVENT, {
      detail: { action: value.key },
    }),
  );
}

export function forwardMailDraftSharingChangedEvent(event: unknown): void {
  if (!event || typeof event !== "object" || typeof window === "undefined")
    return;
  const value = event as Record<string, unknown>;
  if (
    value.source !== "app-state" ||
    value.type !== "change" ||
    typeof value.key !== "string" ||
    !value.key.startsWith(DRAFT_SHARING_APP_STATE_PREFIX)
  )
    return;
  const encoded = value.key.slice(DRAFT_SHARING_APP_STATE_PREFIX.length);
  if (!encoded) return;
  let draftId: string;
  try {
    draftId = decodeURIComponent(encoded);
  } catch {
    return;
  }
  window.dispatchEvent(
    new CustomEvent(MAIL_DRAFT_SHARING_CHANGED_EVENT, { detail: { draftId } }),
  );
}

export function forwardMailPreferencesChangedEvent(event: unknown): void {
  if (!event || typeof event !== "object" || typeof window === "undefined")
    return;
  const value = event as Record<string, unknown>;
  if (value.source === "settings") {
    window.dispatchEvent(new CustomEvent(MAIL_PREFERENCES_CHANGED_EVENT));
    return;
  }
  if (
    value.source === "action" &&
    value.type === "change" &&
    value.key === "update-mail-account-preferences"
  )
    window.dispatchEvent(new CustomEvent(MAIL_PREFERENCES_CHANGED_EVENT));
}
