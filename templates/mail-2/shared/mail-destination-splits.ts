import { isInboxSplitId, type InboxSplitId } from "./inbox-threads.js";

export type MailDestinationSplitId = InboxSplitId;

export function isMailDestinationSplitId(
  splitId: string | null,
  configuredSplitIds?: readonly string[],
): splitId is MailDestinationSplitId {
  return (
    isInboxSplitId(splitId) &&
    (configuredSplitIds === undefined || configuredSplitIds.includes(splitId))
  );
}
