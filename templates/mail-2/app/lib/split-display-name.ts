const SEEDED_SPLIT_NAMES: Record<string, { name: string; key: string }> = {
  important: { name: "Important", key: "mail.inbox.splitImportant" },
  other: { name: "Other", key: "mail.inbox.splitOther" },
};

export function localizedSplitName(
  split: { id?: string; externalId?: string; name: string },
  t: (key: string) => string,
): string {
  const seeded = SEEDED_SPLIT_NAMES[split.externalId ?? split.id ?? ""];
  return seeded && split.name === seeded.name ? t(seeded.key) : split.name;
}
