export function itemAt<T>(list: readonly T[], index: number): T | undefined {
  const resolved = index < 0 ? list.length + index : index;
  return resolved >= 0 && resolved < list.length ? list[resolved] : undefined;
}
