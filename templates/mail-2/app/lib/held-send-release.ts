/**
 * Whether a send the composer is holding can be released as "never sent".
 *
 * A send request that failed is not proof of anything on its own: the request
 * may have reached the outbox before the connection dropped, and it may still
 * enqueue after a status read says `not_found`. `not_found` plus a rejected
 * request is treated as "nothing has been sent YET": the hold is released so
 * the reader can keep working, and the retry reuses the same mutation id so the
 * outbox dedupes if the first request does land.
 */
export function shouldReleaseUnrecordedSend(input: {
  status: string | undefined;
  rejectedMutationId: string | null;
  mutationId: string;
}): boolean {
  return (
    input.status === "not_found" &&
    input.rejectedMutationId !== null &&
    input.rejectedMutationId === input.mutationId
  );
}

export const UNCONFIRMED_STATUS_READ_FAILURE_LIMIT = 1;

export function statusReadFailureAllowsRetry(
  consecutiveFailures: number,
): boolean {
  return consecutiveFailures >= UNCONFIRMED_STATUS_READ_FAILURE_LIMIT;
}

/**
 * The mutation id the next send attempt must use.
 *
 * A released send keeps its id: minting a fresh one would let one message
 * create two outbox records (a double send) if the first request enqueues after
 * the `not_found` read. The server dedupes on `clientMutationId`, so reuse is
 * what makes the release safe.
 */
export function nextSendMutationId(
  releasedMutationId: string | null,
  mint: () => string,
): string {
  return releasedMutationId ?? mint();
}

export interface ReleasedSend {
  mutationId: string;
  content: string;
  generation: number | null;
  draftId: string | null;
}

export function releasedSendFor(
  released: readonly ReleasedSend[],
  composer: { content: string; generation: number; draftId: string | null },
): string | null {
  return (
    released.find(
      (send) =>
        send.content === composer.content &&
        (send.generation === composer.generation ||
          (send.draftId !== null && send.draftId === composer.draftId)),
    )?.mutationId ?? null
  );
}
