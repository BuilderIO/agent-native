import { BULK_FLUSH_OPERATIONS_PER_REQUEST } from "../../../shared/gmail-outbox";

/**
 * Runs the server flush for a bulk selection a few operations at a time, one
 * request after another, so a Select All never fans out into a burst of
 * provider calls.
 */
export async function flushInWaves(
  ids: readonly string[] | undefined,
  flush: (ids?: readonly string[]) => Promise<unknown>,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  if (!ids || ids.length <= BULK_FLUSH_OPERATIONS_PER_REQUEST) {
    await flush(ids);
    return;
  }
  for (
    let offset = 0;
    offset < ids.length && isCurrent();
    offset += BULK_FLUSH_OPERATIONS_PER_REQUEST
  ) {
    await flush(ids.slice(offset, offset + BULK_FLUSH_OPERATIONS_PER_REQUEST));
  }
}
