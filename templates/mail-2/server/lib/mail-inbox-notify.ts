import { recordChange } from "@agent-native/core/server";

export function notifyMailInboxChanged(
  ownerEmail: string,
  accountEmail: string,
): void {
  if (typeof recordChange !== "function") return;
  const normalizedAccount = accountEmail.trim().toLowerCase();
  if (!normalizedAccount) return;
  recordChange({
    source: "mail-inbox-push",
    type: "change",
    key: normalizedAccount,
    owner: ownerEmail,
    accountEmail: normalizedAccount,
  });
}

export function notifyMailDraftChanged(
  ownerEmail: string,
  accountEmail: string,
): void {
  if (typeof recordChange !== "function") return;
  const normalizedAccount = accountEmail.trim().toLowerCase();
  if (!normalizedAccount) return;
  recordChange({
    source: "action",
    type: "change",
    key: "manage-gmail-draft",
    owner: ownerEmail,
    accountEmail: normalizedAccount,
  });
}
