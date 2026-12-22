import {
  createError,
  defineEventHandler,
  getQuery,
  sendRedirect,
  setResponseHeaders,
} from "h3";

import {
  DesktopReleaseError,
  resolveDesktopAssetDownloadUrl,
} from "../../lib/desktop-release.js";

export default defineEventHandler(async (event) => {
  const rawAsset = getQuery(event).asset;
  const assetName = typeof rawAsset === "string" ? rawAsset.trim() : "";
  if (!assetName) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing installer asset name",
    });
  }

  try {
    const waitUntil =
      typeof event.waitUntil === "function"
        ? (promise: Promise<unknown>) => event.waitUntil(promise)
        : undefined;
    const downloadUrl = await resolveDesktopAssetDownloadUrl(
      assetName,
      waitUntil,
    );
    setResponseHeaders(event, {
      "cache-control": "no-store",
    });
    return sendRedirect(event, downloadUrl, 302);
  } catch (error) {
    throw createError({
      statusCode: error instanceof DesktopReleaseError ? error.statusCode : 502,
      statusMessage:
        error instanceof Error ? error.message : "Download resolution failed",
    });
  }
});
