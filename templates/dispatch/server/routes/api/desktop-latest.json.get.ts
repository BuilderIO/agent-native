import { createError, defineEventHandler, setResponseHeaders } from "h3";

import {
  DESKTOP_RELEASE_CACHE_HEADERS,
  DesktopReleaseError,
  getDesktopRelease,
} from "../../lib/desktop-release.js";

export default defineEventHandler(async (event) => {
  try {
    const waitUntil =
      typeof event.waitUntil === "function"
        ? (promise: Promise<unknown>) => event.waitUntil(promise)
        : undefined;
    const release = await getDesktopRelease(waitUntil);
    setResponseHeaders(event, {
      "content-type": "application/json; charset=utf-8",
      ...DESKTOP_RELEASE_CACHE_HEADERS,
    });
    return release;
  } catch (error) {
    throw createError({
      statusCode: error instanceof DesktopReleaseError ? error.statusCode : 502,
      statusMessage:
        error instanceof Error ? error.message : "Release lookup failed",
    });
  }
});
