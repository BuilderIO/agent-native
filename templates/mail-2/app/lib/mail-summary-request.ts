// A one-shot request to auto-start a conversation's summary when it opens.
//
// so pressing `i` on a highlighted conversation opens it with the summary
// surface already running. Ours opened the thread only when the summary was
// started from inside the thread pane, so the list-scope key did nothing.
//
// The request is per-thread and single-shot: the workspace controller records it
// when the list key opens a thread, and MailThreadSummary consumes it once it
// mounts for that same thread. A consume always clears the request, so a thread
// that never renders (its read failed) cannot leave a stale request that fires
// on some later thread.
let pendingThreadId: string | null = null;

/** Record that opening this thread should start its summary. */
export function requestThreadSummary(threadId: string): void {
  pendingThreadId = threadId;
}

/**
 * Take the pending request. Returns true only when it was made for this exact
 * thread; clears it either way.
 */
export function consumeThreadSummaryRequest(threadId: string): boolean {
  const matched = pendingThreadId === threadId;
  pendingThreadId = null;
  return matched;
}

/** Test-only: drop any pending request. */
export function resetThreadSummaryRequestForTest(): void {
  pendingThreadId = null;
}
