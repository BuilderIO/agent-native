import { buildSampleInbox } from "../../server/lib/inbox-fixtures.js";
import {
  isDefaultInboxSplitId,
  type InboxSplitId,
  type InboxThreadItem,
  type InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import { SAMPLE_MAIL_ACCOUNT } from "../../shared/sample-mail.js";
import { readKnownSampleTriage } from "../components/mail/sample-triage-offline.js";
import { filterInboxItems } from "../components/mail/search-state.js";

function applyKnownSampleTriage(
  items: readonly InboxThreadItem[],
): InboxThreadItem[] {
  const read = readKnownSampleTriage();
  if (read.status !== "ready") return [...items];
  const known = read.entries;
  return items.map((item) => {
    const entry = known[item.threadId];
    if (!entry) return item;
    const labels = new Set(item.labels);
    let changed = false;
    if (entry.isArchived === true) {
      labels.delete("INBOX");
      changed = true;
    } else if (entry.isArchived === false) {
      labels.add("INBOX");
      changed = true;
    }
    if (entry.isStarred === true) {
      labels.add("STARRED");
      changed = true;
    } else if (entry.isStarred === false) {
      labels.delete("STARRED");
      changed = true;
    }
    if (entry.labelIds !== undefined) {
      labels.delete("sample-projects");
      for (const label of entry.labelIds) labels.add(label);
      changed = true;
    }
    if (!changed) return item;
    const messageLabels = item.messageLabelIdsByMessage?.map((message) => {
      if (message === null) return null;
      const next = new Set(message);
      if (entry.isArchived === true) next.delete("INBOX");
      else if (entry.isArchived === false) next.add("INBOX");
      if (entry.isStarred === true) next.add("STARRED");
      else if (entry.isStarred === false) next.delete("STARRED");
      if (entry.labelIds !== undefined) {
        next.delete("sample-projects");
        for (const label of entry.labelIds) next.add(label);
      }
      return [...next];
    });
    return {
      ...item,
      ...(entry.isStarred === undefined ? {} : { isStarred: entry.isStarred }),
      ...(messageLabels ? { messageLabelIdsByMessage: messageLabels } : {}),
      labels: [...labels],
    };
  });
}

export function sampleInboxPreview(
  splitId: InboxSplitId,
  folderQuery?: string | null,
): InboxThreadsResult | undefined {
  if (splitId !== "inbox" && !isDefaultInboxSplitId(splitId)) return undefined;
  const query = folderQuery?.trim() ?? "";
  if (!query) {
    const base = buildSampleInbox(splitId);
    return {
      ...base,
      items: applyKnownSampleTriage(base.items).filter((item) =>
        item.labels.includes("INBOX"),
      ),
    };
  }
  const all = buildSampleInbox("inbox");
  return {
    ...all,
    activeSplitId: splitId,
    items: filterInboxItems(
      applyKnownSampleTriage(all.items),
      query,
      Date.now(),
      [SAMPLE_MAIL_ACCOUNT],
    ),
  };
}
