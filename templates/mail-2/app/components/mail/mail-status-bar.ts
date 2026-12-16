export type MailStatusBarKind =
  | "offline"
  | "provider"
  | "gmail-disabled"
  | "rate-limit"
  | "writes-throttled"
  | "writes-paused";

/**
 * The bottom bar for connectivity: this device offline wins over the provider
 * being unreachable, matching the order the notices are chosen in.
 */
export function mailStatusBarKind({
  online,
  providerUnreachable,
  accountDisabled,
  syncErrorCode,
  syncErrorSource,
  writeHeldCode,
}: {
  online: boolean;
  providerUnreachable: boolean;
  accountDisabled?: boolean;
  syncErrorCode?: string;
  /** Which budget refused; absent from an older server, which counts as Google. */
  syncErrorSource?: string;
  /** Why Gmail refused a change the user made that is still queued. */
  writeHeldCode?: "gmail_rate_limited" | "gmail_paused" | null;
}): MailStatusBarKind | null {
  if (accountDisabled) return "gmail-disabled";
  if (!online) return "offline";
  if (writeHeldCode === "gmail_paused") return "writes-paused";
  if (writeHeldCode === "gmail_rate_limited") return "writes-throttled";
  if (
    syncErrorCode === "gmail_rate_limited" &&
    (syncErrorSource === undefined ||
      syncErrorSource === "provider" ||
      syncErrorSource === "core_cooldown")
  )
    return "rate-limit";
  if (providerUnreachable) return "provider";
  return null;
}

type SyncError = { errorCode?: string; errorSource?: string } | undefined;

export function mailStatusSyncError(
  shown: SyncError,
  store: SyncError,
): { syncErrorCode?: string; syncErrorSource?: string } {
  const owner = shown?.errorCode !== undefined ? shown : store;
  return {
    ...(owner?.errorCode !== undefined
      ? { syncErrorCode: owner.errorCode }
      : {}),
    ...(owner?.errorSource !== undefined
      ? { syncErrorSource: owner.errorSource }
      : {}),
  };
}
