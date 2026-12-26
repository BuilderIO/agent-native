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

/** Base64 characters. Past this the server reads the live copy without it. */
export const MAX_LIVE_STATE_CHARS = 1_000_000;
export const MAX_SAVE_REQUEST_BYTES = 3_000_000;
/** Leaves the closing page room to send its last typing beside the save. */
export const MAX_CLOSING_SAVE_REQUEST_BYTES = 32_000;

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

/** `request` with the editor's own doc, unless that makes it too long. */
export function withLiveState<T extends object>(
  request: T,
  liveState: Uint8Array | undefined,
  maxRequestBytes = MAX_SAVE_REQUEST_BYTES,
): T & { authoredLiveStateBase64?: string } {
  if (
    !liveState ||
    !("authoredCandidateContent" in request) ||
    request.authoredCandidateContent === undefined
  )
    return request;
  const chars = Math.ceil(liveState.length / 3) * 4;
  if (chars > Math.min(MAX_LIVE_STATE_CHARS, maxRequestBytes)) return request;
  const rest = new TextEncoder().encode(JSON.stringify(request)).length;
  if (rest + chars > maxRequestBytes) return request;
  return { ...request, authoredLiveStateBase64: bytesToBase64(liveState) };
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
}
