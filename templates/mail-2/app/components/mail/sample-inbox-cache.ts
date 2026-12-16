import type {
  InboxSplitId,
  InboxThreadsResult,
} from "../../../shared/inbox-threads.js";

export function getInboxResultForRender(
  result: InboxThreadsResult | undefined,
  cachedSampleResult: InboxThreadsResult | null,
  sampleMode: boolean,
  splitId: InboxSplitId,
) {
  if (result?.source === "sample") {
    if (!sampleMode) return undefined;
    if (result.activeSplitId === splitId) return result;
  } else if (result) {
    return result;
  }

  if (
    sampleMode &&
    cachedSampleResult?.source === "sample" &&
    cachedSampleResult.activeSplitId === splitId
  ) {
    return cachedSampleResult;
  }

  return undefined;
}
