export function aiSplitInboxState(input: {
  accessPolicyBlocked: boolean;
  connectionResolutionError: boolean;
  connectionResolutionPending: boolean;
  accountRestoring: boolean;
  streamInitialLoading: boolean;
}): { isLoading: boolean; error: boolean } {
  const error = input.accessPolicyBlocked || input.connectionResolutionError;
  const isLoading =
    !input.accessPolicyBlocked &&
    !input.connectionResolutionError &&
    (input.accountRestoring ||
      input.connectionResolutionPending ||
      input.streamInitialLoading);
  return { isLoading, error };
}
