import {
  getAppProductionUrl,
  getConfiguredAppBasePath,
} from "@agent-native/core/server";

import {
  resolvePushAvailability,
  type PushAvailability,
} from "./google-push-channels.js";

/**
 * Whether this deploy can receive Google push notices, and at which address. Kept free of the
 * provider module so the public config read can ask without loading it.
 * `CALENDAR_GOOGLE_PUSH=off` turns push off for a deploy without a code change.
 */
export function currentPushAvailability(): PushAvailability {
  const disabled =
    (process.env.CALENDAR_GOOGLE_PUSH ?? "").trim().toLowerCase() === "off";
  let origin: string | undefined;
  try {
    // No fallback: an unknown origin means this deploy cannot receive webhooks.
    origin = getAppProductionUrl(undefined, { fallback: "" }) || undefined;
  } catch {
    origin = undefined;
  }
  return resolvePushAvailability({
    origin,
    basePath: getConfiguredAppBasePath(),
    disabled,
  });
}
