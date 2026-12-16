export function shouldExitThreadForMissingAccount({
  destination,
  threadId,
  sampleMode,
  sessionStatus,
  connectionPending,
  connectionLoaded,
  accountRestoring,
  accountEmail,
}: {
  destination: "mail" | "calendar";
  threadId: string | null;
  sampleMode: boolean;
  sessionStatus: string;
  connectionPending: boolean;
  connectionLoaded: boolean;
  accountRestoring: boolean;
  accountEmail: string | undefined;
}): boolean {
  if (destination !== "mail" || !threadId || sampleMode) return false;
  if (sessionStatus !== "authenticated" || connectionPending) return false;
  if (!connectionLoaded || accountRestoring) return false;
  return !accountEmail;
}
