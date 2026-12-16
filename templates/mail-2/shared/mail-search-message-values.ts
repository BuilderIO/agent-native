export function matchesMailSearchMessageValues(
  messageValues: readonly (readonly string[] | null)[] | null | undefined,
  query: string,
  excluded = false,
  exact = false,
): boolean | null {
  if (messageValues == null || messageValues.length === 0) return null;

  const normalizedQuery = query.toLocaleLowerCase();
  let hasUnknownMessage = false;
  for (const values of messageValues) {
    if (values === null) {
      hasUnknownMessage = true;
      continue;
    }
    const matches = values.some((value) => {
      const normalizedValue = value.toLocaleLowerCase();
      return exact
        ? normalizedValue === normalizedQuery
        : normalizedValue.includes(normalizedQuery);
    });
    if (matches !== excluded) return true;
  }

  return hasUnknownMessage ? null : false;
}
