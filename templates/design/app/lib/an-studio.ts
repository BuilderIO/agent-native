import { useLaunchDarklyFlag } from "@agent-native/core/client/launchdarkly";

export function useAnStudioEnabled(): boolean {
  return useLaunchDarklyFlag("an-studio");
}
