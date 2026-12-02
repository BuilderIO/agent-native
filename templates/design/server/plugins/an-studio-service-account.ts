import { registerAnStudioServiceAccountRefresh } from "@agent-native/core/server";

let unregister: (() => void) | undefined;

export default function registerAnStudioServiceAccountRefreshPlugin(
  nitroApp?: any,
) {
  unregister ??= registerAnStudioServiceAccountRefresh();
  nitroApp?.hooks?.hook?.("close", () => {
    unregister?.();
    unregister = undefined;
  });
}
