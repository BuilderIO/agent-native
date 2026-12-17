export function recoveryDismissalKey(account: string | null): string {
  return account?.trim().toLowerCase() ?? "";
}

export function shouldShowAccessRecovery(input: {
  needsAttention: boolean;
  connectionLoaded: boolean;
  account: string | null;
  dismissedFor: string | null;
}): boolean {
  if (!input.needsAttention || !input.connectionLoaded) return false;
  return input.dismissedFor !== recoveryDismissalKey(input.account);
}
