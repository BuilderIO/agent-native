import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

const settingKey = (accountEmail: string) =>
  `mail-2.blocked-senders.${accountEmail.trim().toLowerCase()}`;

const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/^@/, "");

const sortedUnique = (values: string[]) =>
  [...new Set(values.map(normalize).filter((value) => value.length > 0))].sort(
    (left, right) => left.localeCompare(right),
  );

export async function readStoredBlockedSenders(
  ownerEmail: string,
  accountEmail: string,
): Promise<string[] | null> {
  const stored = await getUserSetting(ownerEmail, settingKey(accountEmail));
  return Array.isArray(stored?.senders)
    ? sortedUnique(
        stored.senders.filter(
          (entry): entry is string => typeof entry === "string",
        ),
      )
    : null;
}

export async function storeBlockedSenders(
  ownerEmail: string,
  accountEmail: string,
  senders: string[],
): Promise<string[]> {
  const next = sortedUnique(senders);
  await mutateUserSetting(ownerEmail, settingKey(accountEmail), () => ({
    senders: next,
  }));
  return next;
}

export async function updateStoredBlockedSenders(
  ownerEmail: string,
  accountEmail: string,
  change: { add: string } | { remove: string },
): Promise<void> {
  if ((await readStoredBlockedSenders(ownerEmail, accountEmail)) === null)
    return;
  await mutateUserSetting(ownerEmail, settingKey(accountEmail), (current) => {
    const existing = Array.isArray(current?.senders)
      ? current.senders.filter(
          (entry): entry is string => typeof entry === "string",
        )
      : [];
    if ("add" in change)
      return { senders: sortedUnique([...existing, change.add]) };
    const removed = normalize(change.remove);
    return {
      senders: sortedUnique(
        existing.filter((entry) => normalize(entry) !== removed),
      ),
    };
  });
}
