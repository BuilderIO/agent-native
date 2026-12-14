import { appPath } from "@agent-native/core/client/api-path";
import {
  agentNativeApiDisabledReason,
  setAgentNativeApiDisabled,
} from "@agent-native/core/client/host";

const PAGE_VIEW_API_OFF = "page view with no session";

// A page shown in a chat draws only the data the chat hands it: it has no
// session and calls none of the app's API.
export function isPageViewRoute(routePath: string): boolean {
  return routePath.startsWith("/view/");
}

export function loadsPageView(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith(appPath("/view/"))
  );
}

// The API is off while the window shows a page view and on again once it
// leaves one. When something else turned it off first, its reason stays,
// through the page view and after it.
export function syncPageViewApi(onPageView: boolean): void {
  if (typeof window === "undefined") return;
  if (onPageView) {
    if (agentNativeApiDisabledReason() === null) {
      setAgentNativeApiDisabled(PAGE_VIEW_API_OFF);
    }
  } else if (agentNativeApiDisabledReason() === PAGE_VIEW_API_OFF) {
    setAgentNativeApiDisabled(null);
  }
}
