function storageKey(owner: string, account: string, draftId: string) {
  return `mail2:compose-send-later:${[owner.toLowerCase(), account.toLowerCase(), draftId].map(encodeURIComponent).join(":")}`;
}

export function loadDraftSendLater(
  owner: string,
  account: string,
  draftId: string,
): Date | null {
  try {
    const raw = window.localStorage.getItem(
      storageKey(owner, account, draftId),
    );
    if (!raw) return null;
    const value = JSON.parse(raw) as { scheduledAt?: unknown };
    if (typeof value.scheduledAt !== "string") return null;
    const scheduledAt = new Date(value.scheduledAt);
    return Number.isFinite(scheduledAt.getTime()) ? scheduledAt : null;
  } catch {
    return null;
  }
}

export function saveDraftSendLater(
  owner: string,
  account: string,
  draftId: string,
  scheduledAt: Date | null,
): boolean {
  try {
    const key = storageKey(owner, account, draftId);
    if (scheduledAt)
      window.localStorage.setItem(
        key,
        JSON.stringify({ scheduledAt: scheduledAt.toISOString() }),
      );
    else window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
