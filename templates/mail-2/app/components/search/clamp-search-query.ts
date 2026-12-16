export function clampSearchQuery(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  const high = value.charCodeAt(maxLength - 1);
  const low = value.charCodeAt(maxLength);
  const splitsPair =
    maxLength > 0 &&
    high >= 0xd800 &&
    high <= 0xdbff &&
    low >= 0xdc00 &&
    low <= 0xdfff;
  return value.slice(0, splitsPair ? maxLength - 1 : maxLength);
}
