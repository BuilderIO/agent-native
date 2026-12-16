import type { InboxThreadsResult } from "../../../shared/inbox-threads";

export function mirrorDrivesListFor({
  usingLocalInbox,
  localSeeded,
  localRowCount,
  queryData,
}: {
  usingLocalInbox: boolean;
  localSeeded: boolean;
  localRowCount: number;
  queryData: InboxThreadsResult | undefined;
}): boolean {
  return (
    usingLocalInbox &&
    !localSeeded &&
    localRowCount === 0 &&
    queryData?.source === "gmail" &&
    Boolean(queryData.page?.hasMore && queryData.page.nextCursor)
  );
}
