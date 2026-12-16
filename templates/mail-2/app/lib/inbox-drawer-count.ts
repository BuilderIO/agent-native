/**
 * The number the drawer's Inbox row shows.
 *
 * A count is only this reader's own when a mailbox is actually connected: on a
 * fresh account, or one that is still connecting, any cached split total
 * belongs to no mailbox of hers, so the row shows no number at all rather than
 * someone else's mail volume.
 *
 * With a connected mailbox the separated Important/Other splits win; under the
 * unified inbox the single Inbox split carries the total. Zero is shown as
 * nothing, and a capped count keeps its "+" so the drawer never claims a total
 * it does not know (the same convention the split tabs use).
 */
export type DrawerCountSplit = {
  id: string;
  total?: number | null;
  complete?: boolean;
};

function formatDrawerCount(
  counted: readonly DrawerCountSplit[],
): string | null {
  if (!counted.length) return null;
  const sum = counted.reduce((total, split) => total + (split.total ?? 0), 0);
  if (sum <= 0 || sum >= 1_000) return null;
  return counted.some(
    (split) => split.total == null || split.complete === false,
  )
    ? `${sum}+`
    : String(sum);
}

export function inboxDrawerCount(
  splits: readonly DrawerCountSplit[] | null | undefined,
  connectedAccountEmail: string | null | undefined,
): string | null {
  if (!connectedAccountEmail || !connectedAccountEmail.trim()) return null;
  const all = splits ?? [];
  const separated = all.filter(
    (split) => split.id === "important" || split.id === "other",
  );
  const unified = all.find((split) => split.id === "inbox");
  const counted = separated.length ? separated : unified ? [unified] : [];
  return formatDrawerCount(counted);
}

/**
 * The number one separated split's drawer sub-row shows, with the same
 * connected-mailbox and capped-count rules as the Inbox row.
 */
export function splitDrawerCount(
  splits: readonly DrawerCountSplit[] | null | undefined,
  splitId: string,
  connectedAccountEmail: string | null | undefined,
): string | null {
  if (!connectedAccountEmail || !connectedAccountEmail.trim()) return null;
  const split = (splits ?? []).find((item) => item.id === splitId);
  return split ? formatDrawerCount([split]) : null;
}
