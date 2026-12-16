export function resolveLabelPaneLoading({
  accountEmail,
  native,
  isLoading,
  isPending,
}: {
  accountEmail: string | undefined;
  native: boolean;
  isLoading: boolean;
  isPending: boolean;
}): boolean {
  if (!accountEmail) return false;
  return native ? isLoading : isPending;
}
