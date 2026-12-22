import {
  defineEventHandler,
  getQuery,
  getRequestURL,
  setResponseHeaders,
} from "h3";

import {
  DESKTOP_RELEASE_CACHE_HEADERS,
  type DesktopDownloadManifest,
  getDesktopDownloadManifest,
  getDesktopReleaseError,
} from "../../../lib/desktop-releases";
import { publicApiError } from "../../../lib/public-api-errors";
import { desktopMailer } from "../../lib/desktop-mail";

export default defineEventHandler(async (event) => {
  const queryChannel = getQuery(event).channel;
  const channel =
    queryChannel === "production" || queryChannel === "nightly"
      ? queryChannel
      : getRequestURL(event).hostname === "beta.agent-native.com"
        ? "nightly"
        : "production";
  let manifest: DesktopDownloadManifest;
  try {
    manifest = await getDesktopDownloadManifest(channel);
  } catch (error) {
    const e = getDesktopReleaseError(error);
    return publicApiError(
      event,
      e.statusCode,
      {
        code: "desktop_release_unavailable",
        message: "Desktop release information is temporarily unavailable.",
        resolution:
          "Retry shortly. If the problem persists, check the Agent-Native release page.",
      },
      "public, max-age=30",
    );
  }

  setResponseHeaders(event, {
    "content-type": "application/json; charset=utf-8",
    // The next request should see the result of background revalidation.
    ...(manifest.stale
      ? { "cache-control": "public, max-age=0, must-revalidate" }
      : DESKTOP_RELEASE_CACHE_HEADERS),
  });
  return { ...manifest, desktopLinkEmail: !!desktopMailer() };
});
