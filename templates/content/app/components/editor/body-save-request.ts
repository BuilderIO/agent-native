import { ACTION_KEEPALIVE_BODY_BUDGET_BYTES } from "@agent-native/core/client/hooks";
import {
  createSnapshot,
  decodeStateVector,
  decodeUpdate,
  encodeSnapshot,
  encodeStateVectorFromUpdate,
} from "yjs";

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
  /** Read in one step with `candidateContent`. Never kept in a draft. */
  liveState?: Uint8Array;
}

/** Base64 characters. Past this only a snapshot of the doc goes along. */
export const MAX_LIVE_STATE_CHARS = 1_000_000;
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

/** Everything a doc has by name, deletions included, without its text. */
function snapshotOf(state: Uint8Array): Uint8Array {
  return encodeSnapshot(
    createSnapshot(
      decodeUpdate(state).ds,
      decodeStateVector(encodeStateVectorFromUpdate(state)),
    ),
  );
}

const base64Length = (bytes: Uint8Array) => Math.ceil(bytes.length / 3) * 4;

/**
 * `request` with the editor's own doc, or with only a snapshot of it when that
 * makes it too long. A closing page has little room, so it sends the snapshot.
 */
export function withLiveState<T extends object>(
  request: T,
  liveState: Uint8Array | undefined,
  page: "open" | "closing" = "open",
): T & {
  authoredLiveStateBase64?: string;
  authoredLiveSnapshotBase64?: string;
} {
  if (
    !liveState ||
    !("authoredCandidateContent" in request) ||
    request.authoredCandidateContent === undefined
  )
    return request;
  const room =
    (page === "closing"
      ? ACTION_KEEPALIVE_BODY_BUDGET_BYTES
      : MAX_SAVE_REQUEST_BYTES) -
    new TextEncoder().encode(JSON.stringify(request)).length -
    '"authoredLiveSnapshotBase64":"",'.length;
  const most = Math.min(room, MAX_LIVE_STATE_CHARS);
  if (page === "open" && base64Length(liveState) <= most)
    return { ...request, authoredLiveStateBase64: bytesToBase64(liveState) };
  const snapshot = snapshotOf(liveState);
  return base64Length(snapshot) <= most
    ? { ...request, authoredLiveSnapshotBase64: bytesToBase64(snapshot) }
    : request;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
}
