/**
 * Indexed read for fixed film data (keyframes, points, layouts). The data is
 * authored alongside the scene, so a missing index is a bug in the film:
 * throw instead of drawing from `undefined`.
 */
export function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined)
    throw new RangeError(`Film data has no item at index ${index}`);
  return item;
}

/** Keyed read for fixed film data; throws on a key the film never defined. */
export function entry<T>(record: Partial<Record<string, T>>, key: string): T {
  const item = record[key];
  if (item === undefined)
    throw new RangeError(`Film data has no entry "${key}"`);
  return item;
}
