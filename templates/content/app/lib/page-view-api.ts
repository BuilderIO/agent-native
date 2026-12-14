import { appPath } from "@agent-native/core/client/api-path";
import { setAgentNativeApiDisabled } from "@agent-native/core/client/host";

export function turnOffApiOnPageView(): void {
  if (typeof window === "undefined") return;
  if (!window.location.pathname.startsWith(appPath("/view/"))) return;
  setAgentNativeApiDisabled("page view with no session");
}
