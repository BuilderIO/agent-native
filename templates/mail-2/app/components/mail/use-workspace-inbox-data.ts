import { useEffect, useMemo, useState } from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import { sampleInboxPreview } from "../../lib/sample-inbox-preview";
import { mirrorDrivesListFor } from "./mirror-drives-list";
import { getInboxResultForRender } from "./sample-inbox-cache";
import { overlayQueuedSampleResult } from "./sample-triage-offline";

export function useWorkspaceInboxData({
  sampleMode,
  queryData,
  providerData,
  localData,
  canKeep,
  usingLocalInbox,
  localSeeded = false,
  inboxView = true,
  splitId,
  samplePreviewSplitId = null,
  samplePreviewFolderQuery = null,
}: {
  sampleMode: boolean;
  queryData: InboxThreadsResult | undefined;
  providerData: InboxThreadsResult | undefined;
  localData: InboxThreadsResult | undefined;
  canKeep?: ((threadId: string) => boolean) | undefined;
  usingLocalInbox: boolean;
  localSeeded?: boolean;
  inboxView?: boolean;
  splitId: Parameters<typeof getInboxResultForRender>[3];
  samplePreviewSplitId?: Parameters<typeof getInboxResultForRender>[3] | null;
  samplePreviewFolderQuery?: string | null;
}) {
  const [cachedSampleInbox, setCachedSampleInbox] =
    useState<InboxThreadsResult | null>(null);
  useEffect(() => {
    if (!sampleMode) setCachedSampleInbox(null);
    else if (queryData?.source === "sample") setCachedSampleInbox(queryData);
  }, [queryData, sampleMode]);
  const mirrorDrivesList = mirrorDrivesListFor({
    usingLocalInbox,
    localSeeded,
    localRowCount: localData?.items.length ?? 0,
    queryData,
  });
  const mirror = useMemo(
    () => mirrorFallback(queryData, inboxView),
    [queryData, inboxView],
  );
  // The first local page may cover only a prefix of the visible split.
  // Keep the remaining rows only while that same mailbox is starting up.
  const localPage = useMemo(() => {
    if (
      !canKeep ||
      !mirror ||
      !localData?.items.length ||
      localData.items.length >= mirror.items.length ||
      localData.sync?.status !== "initial" ||
      localData.sync.coverage !== "recent" ||
      localData.activeSplitId !== splitId ||
      mirror.activeSplitId !== splitId ||
      localData.connection.status !== "connected" ||
      mirror.connection.status !== "connected" ||
      localData.connection.accountEmail !== mirror.connection.accountEmail ||
      !localData.items.every(
        (item, i) => item.threadId === mirror.items[i]?.threadId,
      )
    )
      return localData;
    const tail = mirror.items
      .slice(localData.items.length)
      .filter((item) => canKeep(item.threadId));
    if (!tail.length) return localData;
    return {
      ...localData,
      items: localData.items.concat(tail),
      ...(mirror.stale && { stale: mirror.stale }),
    };
  }, [canKeep, localData, mirror, splitId]);
  const samplePreview = useMemo(
    () =>
      sampleMode && samplePreviewSplitId
        ? sampleInboxPreview(
            samplePreviewSplitId,
            samplePreviewFolderQuery,
            cachedSampleInbox?.source === "sample"
              ? cachedSampleInbox.items
              : undefined,
          )
        : undefined,
    [
      sampleMode,
      samplePreviewSplitId,
      samplePreviewFolderQuery,
      cachedSampleInbox,
    ],
  );
  // An empty fixture answer for a folder query is not authoritative: server
  // triage the reader did not make locally (the agent's stars, for one) is not
  // in the fixture. Leave the list loading until the sample list action answers.
  const samplePreviewForRender =
    samplePreview &&
    samplePreviewFolderQuery &&
    samplePreview.items.length === 0
      ? undefined
      : samplePreview;
  const rendered = sampleMode
    ? getInboxResultForRender(
        providerData ?? queryData ?? samplePreviewForRender,
        cachedSampleInbox,
        true,
        splitId,
      )
    : usingLocalInbox
      ? localData?.items.length || localSeeded
        ? localPage
        : mirrorDrivesList
          ? mirrorFallback(providerData ?? queryData, inboxView, true)
          : (mirror ?? localData)
      : providerData;
  return useMemo(
    () => (sampleMode ? overlayQueuedSampleResult(rendered) : rendered),
    [rendered, sampleMode],
  );
}

function mirrorFallback(
  queryData: InboxThreadsResult | undefined,
  inboxView: boolean,
  keepEmpty = false,
): InboxThreadsResult | undefined {
  if (!queryData) return undefined;
  const items = inboxView
    ? queryData.items.filter((item) => item.labels.includes("INBOX"))
    : queryData.items;
  if (!items.length && !keepEmpty) return undefined;
  return { ...queryData, items, splits: [] };
}
