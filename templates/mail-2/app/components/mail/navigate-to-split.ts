type UpdateParams = (
  updates: Record<string, string | null>,
  replace?: boolean,
  searchQuery?: string,
  flushSync?: boolean,
) => void;

export function navigateToSplit(
  updateParams: UpdateParams,
  splitId: string,
  alsoSet: Record<string, string | null> = {},
) {
  updateParams(
    {
      ...alsoSet,
      split: splitId,
      folder: null,
      selected: null,
      thread: null,
      filters: null,
    },
    false,
    undefined,
    true,
  );
}
