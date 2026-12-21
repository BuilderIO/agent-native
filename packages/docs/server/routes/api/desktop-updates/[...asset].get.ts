import {
  createError,
  defineEventHandler,
  getRouterParam,
  setResponseHeaders,
} from "h3";

import {
  DESKTOP_RELEASE_CACHE_HEADERS,
  getDesktopReleaseError,
  isDesktopUpdateMetadataAsset,
  legacyNoUpdateManifest,
} from "../../../../lib/desktop-releases";
import { publicApiError } from "../../../../lib/public-api-errors";

function safeAssetName(value: string | undefined): string {
  const asset = value?.trim() ?? "";
  if (
    !asset ||
    asset.includes("/") ||
    asset.includes("\\") ||
    !/^[A-Za-z0-9._ -]+$/.test(asset)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid desktop update asset",
    });
  }
  return asset;
}

function parseUpdatePath(value: string | undefined): string {
  const segments = (value ?? "").split("/");
  return segments[0] === "nightly"
    ? segments.slice(1).join("/")
    : (value ?? "");
}

export default defineEventHandler(async (event) => {
  try {
    const assetName = safeAssetName(
      parseUpdatePath(getRouterParam(event, "asset")),
    );
    if (!isDesktopUpdateMetadataAsset(assetName)) {
      throw createError({
        statusCode: 404,
        statusMessage: "Desktop update asset not found",
      });
    }

    setResponseHeaders(event, {
      ...DESKTOP_RELEASE_CACHE_HEADERS,
      "content-type": "text/yaml; charset=utf-8",
    });
    return legacyNoUpdateManifest();
  } catch (error) {
    const e = getDesktopReleaseError(error);
    const statusCode = e.statusCode;
    const isClientError = statusCode === 400 || statusCode === 404;
    return publicApiError(
      event,
      statusCode,
      {
        code:
          statusCode === 400
            ? "invalid_desktop_update_asset"
            : statusCode === 404
              ? "desktop_update_asset_not_found"
              : "desktop_release_unavailable",
        message: isClientError
          ? e.statusMessage
          : "Desktop release information is temporarily unavailable.",
        resolution: isClientError
          ? "Use a supported updater asset from the OpenAPI specification."
          : "Retry shortly. If the problem persists, check the Agent-Native release page.",
      },
      isClientError ? "no-store" : "public, max-age=30",
    );
  }
});
