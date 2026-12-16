type MailConnectionQueryStatus = {
  isFetching: boolean;
  isPending: boolean;
  isPlaceholderData: boolean;
};

export function mailConnectionQueryIsLoading(
  connectionQuery: MailConnectionQueryStatus,
): boolean {
  return (
    connectionQuery.isPending ||
    connectionQuery.isFetching ||
    connectionQuery.isPlaceholderData
  );
}

export function mailComposeRecoveryIdentity({
  accountEmail,
  connectionQuery,
  orgId,
  sampleMode,
  sessionStatus,
  userId,
}: {
  accountEmail: string | null | undefined;
  connectionQuery: MailConnectionQueryStatus;
  orgId: string | null | undefined;
  sampleMode: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
}): string | null {
  if (sessionStatus !== "authenticated" || !orgId || !userId) return null;
  if (
    mailConnectionQueryIsLoading(connectionQuery) &&
    !sampleMode &&
    !accountEmail
  )
    return null;

  return JSON.stringify([
    userId,
    orgId,
    sampleMode ? "sample" : (accountEmail?.toLowerCase() ?? "unconnected"),
  ]);
}
