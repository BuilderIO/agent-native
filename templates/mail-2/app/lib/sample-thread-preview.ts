import {
  buildSampleInbox,
  getSampleThread,
} from "../../server/lib/inbox-fixtures.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";

export function sampleThreadPreview(
  threadId: string,
  threadDate?: string | null,
): InboxThreadDetailResult | null {
  const detail = getSampleThread(threadId, Date.now(), threadDate);
  if (!detail) return null;
  const item = buildSampleInbox("inbox").items.find(
    (candidate) => candidate.threadId === threadId,
  );
  return item ? { ...detail, item } : detail;
}
