import { ACTION_KEEPALIVE_BODY_BUDGET_BYTES } from "@agent-native/core/client/hooks";
import { encodeSnapshot, type Snapshot } from "yjs";

import { authoredCandidateMatchesContent } from "./document-save-retry";

/** What an edit was typed on, and the editor's own doc as it read then. */
export interface AuthoredContentIntent {
  editGeneration: number;
  baseRevision?: string | undefined;
  baseObserved?: true;
  /** The person saw the base and chose this text over it. */
  baseReviewed?: true;
  baseContent: string;
  candidateContent: string;
  /**
   * What the editor's own doc held, deletions included, read in one step with
   * `candidateContent`. Never kept in a draft.
   */
  liveSnapshot?: Snapshot;
}

const READS_KEPT = 8;

/**
 * Keeps what the editor's own doc held when its text was read. Only a text the
 * editor showed gets it: any other has nothing to prove with. An edit can be
 * reported after the next one was read, so a few are kept. A draft being put
 * back may have been shown before too, so it has to be what is shown now.
 */
export function shownText() {
  const reads = new Map<string, Snapshot>();
  let last: string | null = null;
  return {
    read(content: string, snapshot: Snapshot) {
      reads.delete(content);
      reads.set(content, snapshot);
      last = content;
      for (const oldest of reads.keys()) {
        if (reads.size <= READS_KEPT) break;
        reads.delete(oldest);
      }
    },
    snapshotOf(content: string): Snapshot | undefined {
      return reads.get(content);
    },
    shownNow(content: string): Snapshot | undefined {
      return last === content ? reads.get(content) : undefined;
    },
  };
}

export const MAX_SAVE_REQUEST_BYTES = 3_000_000;

/**
 * The fields every save of a page's body carries. Without `liveCopyAware` the
 * server takes the save for one of a page loaded before the live copy counted.
 */
export function bodySaveFields(
  content: string | undefined,
  intent: AuthoredContentIntent | undefined,
) {
  if (content === undefined) return {};
  return {
    liveCopyAware: true as const,
    ...(intent?.baseRevision &&
    authoredCandidateMatchesContent(content, intent.candidateContent)
      ? {
          authoredBaseObserved: intent.baseObserved,
          authoredBaseReviewed: intent.baseReviewed,
          authoredBaseRevision: intent.baseRevision,
          authoredBaseContent: intent.baseContent,
          authoredCandidateContent: intent.candidateContent,
        }
      : {}),
  };
}

/**
 * `request` with what the editor's own doc held, unless that makes it too long.
 * The server proves with it that its live copy has everything this text had.
 */
export function withLiveSnapshot<T extends object>(
  request: T,
  snapshot: Snapshot | undefined,
  page: "open" | "closing" = "open",
): T & { authoredLiveSnapshotBase64?: string } {
  if (
    !snapshot ||
    !("authoredCandidateContent" in request) ||
    request.authoredCandidateContent === undefined
  )
    return request;
  const proven = {
    ...request,
    authoredLiveSnapshotBase64: bytesToBase64(encodeSnapshot(snapshot)),
  };
  // A closing page's request over the browser's budget goes out as an ordinary
  // one, so the snapshot only costs something when it is what goes over it.
  const most =
    page === "closing" && bytesOf(request) <= ACTION_KEEPALIVE_BODY_BUDGET_BYTES
      ? ACTION_KEEPALIVE_BODY_BUDGET_BYTES
      : MAX_SAVE_REQUEST_BYTES;
  return bytesOf(proven) <= most ? proven : request;
}

function bytesOf(request: object): number {
  return new TextEncoder().encode(JSON.stringify(request)).length;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
}
