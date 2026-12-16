import { readMailSplitSettings } from "./mail-split-settings.js";

export async function readExcludedSplitLabels(
  ownerEmail: string | undefined,
  accountEmail: string,
): Promise<string[]> {
  if (!ownerEmail) throw new Error("Split settings require an owner.");
  const settings = await readMailSplitSettings(ownerEmail, accountEmail);
  const labels = new Set<string>();
  for (const split of settings.splits) {
    if (split.isDisabled) continue;
    if (split.type !== "custom" && split.type !== "reminders") continue;
    if (split.leaveThreadsInImportantOther) continue;
    for (const label of split.labelIds) labels.add(label);
  }
  return [...labels];
}
