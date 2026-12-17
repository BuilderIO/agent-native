import { defineEventHandler, getRequestHeaders, setResponseStatus } from "h3";

import { handlePushNotification } from "../google-push-channels.js";
import {
  pushNotificationEffects,
  sqlPushChannelStore,
} from "../google-push-runtime.js";

/**
 * Google Calendar push notices (`events.watch` channels). An inbound provider webhook, so a route
 * rather than an action: Google posts here with the channel id and token in headers and no body.
 *
 * It only validates the channel, marks the one calendar dirty in SQL and announces it on the shared
 * sync transport, then answers. The re-read runs when the open view refetches, never in here.
 */
export default defineEventHandler(async (event) => {
  try {
    const result = await handlePushNotification({
      headers: getRequestHeaders(event),
      store: sqlPushChannelStore,
      effects: pushNotificationEffects,
    });
    setResponseStatus(event, result.status);
    return "";
  } catch (error) {
    // A 5xx makes Google retry the notice with backoff.
    console.error(
      "[calendar-2] google push notice not recorded:",
      error instanceof Error ? error.name : "unknown error",
    );
    setResponseStatus(event, 500);
    return "";
  }
});
