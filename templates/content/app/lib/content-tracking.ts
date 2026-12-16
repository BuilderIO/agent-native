import { configureTracking } from "@agent-native/core/client/analytics";

import { isPageViewPath } from "./page-view-route";
import { isWorkingCopyRoute } from "./working-copies";

const FORM_LINK_PATH = /(?:^|\/)form\/[^/]+\/?$/;

export function shouldCaptureContentPath(pathname: string): boolean {
  return (
    !FORM_LINK_PATH.test(pathname) &&
    !isPageViewPath(pathname) &&
    !isWorkingCopyRoute(pathname)
  );
}

let trackingStarted = false;

// A page shown in a chat sends no analytics, so a window that opens on one
// starts tracking only once it leaves for the rest of the app.
export function startContentTracking(): void {
  if (trackingStarted) return;
  trackingStarted = true;
  configureTracking({
    getDefaultProps: (_name, properties) => ({
      ...properties,
      app: "agent-native-content",
    }),
    contentCaptureForPath: shouldCaptureContentPath,
  });
}
