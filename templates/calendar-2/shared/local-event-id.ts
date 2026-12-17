/**
 * The local event id a keyed create inserts, as a UUID-shaped string. The server derives it from
 * the client mutation id so a retry returns the first attempt's row; the client derives the same id
 * so the optimistic chip carries the id the row will have instead of a placeholder that is swapped
 * out when the write lands.
 */
export function formatLocalEventId(hex: string): string {
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${((Number.parseInt(hex[16] ?? "0", 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

/** The exact string the local event id hashes: owner and mutation key, normalized. */
export function localEventIdHashInput(
  ownerEmail: string,
  clientMutationId: string,
): string {
  return `${ownerEmail.trim().toLowerCase()}\n${clientMutationId}`;
}
