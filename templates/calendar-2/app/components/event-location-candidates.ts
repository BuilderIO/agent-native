export type LocationCandidate = { name: string; formattedAddress?: string };

export function mergeLocationCandidates({
  query,
  places,
  recents,
  known,
  eventLocations,
  max,
}: {
  query: string;
  places: LocationCandidate[];
  recents: LocationCandidate[];
  known: LocationCandidate[];
  eventLocations: LocationCandidate[];
  max: number;
}): LocationCandidate[] {
  const trimmed = query.trim();
  if (!trimmed) return recents.slice(0, max);

  const seen = new Set<string>();
  const merged: LocationCandidate[] = [];
  for (const entry of [...places, ...recents, ...known, ...eventLocations]) {
    const key = `${entry.name}\u0000${entry.formattedAddress ?? ""}`;
    if (
      !entry.name ||
      (entry.name === trimmed && !entry.formattedAddress) ||
      seen.has(entry.name) ||
      seen.has(key)
    )
      continue;
    seen.add(entry.name);
    seen.add(key);
    merged.push(entry);
    if (merged.length >= max) break;
  }
  return [{ name: trimmed }, ...merged];
}
