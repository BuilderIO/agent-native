import { visibleInboxLabels } from "../../../shared/label-chips";
import type { LabelCatalogEntry } from "../../../shared/label-chips";

// (ContactModel.getRemoveAllLabelIds = getLabels with visible/showAI) and, when
// the thread is still in the inbox, INBOX itself so the archive follows. The
// provider takes the whole change in one call, so this returns the frozen set.
export function removeAllLabelIds(
  labelIds: readonly string[],
  catalog: readonly LabelCatalogEntry[] | undefined,
): string[] {
  const ids = visibleInboxLabels(labelIds, catalog, undefined, {
    includeUserLabels: true,
  }).map((chip) => chip.id);
  if (labelIds.includes("INBOX")) ids.push("INBOX");
  return [...new Set(ids)];
}

export function sampleRemoveAllLabelsPatch(
  labelIds: readonly string[],
): { labelIds: Array<"sample-projects">; isArchived?: true } | null {
  const isInInbox = labelIds.includes("INBOX");
  if (!isInInbox && !labelIds.includes("sample-projects")) return null;
  return {
    labelIds: [],
    ...(isInInbox ? { isArchived: true } : {}),
  };
}

export function removeAllLabelsMessageKey(
  removedIds: readonly string[],
): string {
  return removedIds.includes("INBOX")
    ? "mail.thread.removedAllLabelsDone"
    : "mail.thread.removedAllLabels";
}
