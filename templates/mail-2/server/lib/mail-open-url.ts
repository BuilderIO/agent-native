import {
  getRequestContext,
  resolveAppRuntimeUrl,
  toAbsoluteOpenUrl,
} from "@agent-native/core/server";

export function mailOpenUrl(path: string): string {
  return toAbsoluteOpenUrl(
    path,
    getRequestContext()?.requestOrigin ?? resolveAppRuntimeUrl(),
  );
}
