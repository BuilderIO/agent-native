export function nextComposeHistoryReopenKey({
  navigationType,
  previousLocationKey,
  locationKey,
  reopenKey,
}: {
  navigationType: string;
  previousLocationKey: string;
  locationKey: string;
  reopenKey: string | null;
}): string | null {
  if (navigationType !== "POP" || previousLocationKey === locationKey)
    return reopenKey;
  return locationKey;
}
