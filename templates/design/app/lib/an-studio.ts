import {
  useLaunchDarklyFlag,
  useLaunchDarklyFlagStatus,
} from "@agent-native/core/client/launchdarkly";

export function useAnStudioEnabled(): boolean {
  return useLaunchDarklyFlag("an-studio");
}

export function useAnStudioFlag() {
  return useLaunchDarklyFlagStatus("an-studio");
}
