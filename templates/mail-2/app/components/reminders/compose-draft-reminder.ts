import type { LocalComposeDeferredSelection } from "../mail/LocalCompose";

type DraftReminder = Extract<
  LocalComposeDeferredSelection,
  { kind: "remind-me" }
>;

function storageKey(owner: string, account: string, draftId: string) {
  return `mail2:compose-reminder:${[owner.toLowerCase(), account.toLowerCase(), draftId].map(encodeURIComponent).join(":")}`;
}

export function loadDraftReminder(
  owner: string,
  account: string,
  draftId: string,
): DraftReminder | null {
  try {
    const raw = window.localStorage.getItem(
      storageKey(owner, account, draftId),
    );
    if (!raw) return null;
    const value = JSON.parse(raw) as {
      scheduledAt?: unknown;
      condition?: unknown;
    };
    if (
      typeof value.scheduledAt !== "string" ||
      (value.condition !== "if-no-reply" && value.condition !== "regardless")
    )
      return null;
    const scheduledAt = new Date(value.scheduledAt);
    return Number.isFinite(scheduledAt.getTime())
      ? { kind: "remind-me", scheduledAt, condition: value.condition }
      : null;
  } catch {
    return null;
  }
}

export function saveDraftReminder(
  owner: string,
  account: string,
  draftId: string,
  reminder: DraftReminder | null,
): boolean {
  try {
    const key = storageKey(owner, account, draftId);
    if (reminder)
      window.localStorage.setItem(
        key,
        JSON.stringify({
          scheduledAt: reminder.scheduledAt.toISOString(),
          condition: reminder.condition,
        }),
      );
    else window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
