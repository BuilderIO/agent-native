import {
  getRequestContext,
  runWithRequestContext,
} from "../server/request-context.js";
import type { PlatformAdapter } from "./types.js";

const REPLY_METHODS: ReadonlySet<PropertyKey> = new Set([
  "hydrateIncomingMessage",
  "hydrateIncomingIdentity",
  "sendResponse",
  "sendSystemNotice",
  "postProcessingPlaceholder",
]);
const PROGRESS_METHODS: ReadonlySet<PropertyKey> = new Set([
  "startRunProgress",
  "resumeRunProgress",
]);
const PROGRESS_DELIVERY_METHODS: ReadonlySet<PropertyKey> = new Set([
  "onEvent",
  "complete",
  "fail",
]);

function runAsReply<T>(platform: string, fn: () => T): T | Promise<T> {
  return runWithRequestContext(
    { ...getRequestContext(), integrationReplyPlatform: platform },
    fn,
  );
}

function progressWithReplyCredentials(
  progress: unknown,
  platform: string,
): unknown {
  if (!progress || typeof progress !== "object") return progress;
  return new Proxy(progress, {
    get(target, prop, receiver) {
      const value: unknown = Reflect.get(target, prop, receiver);
      if (!PROGRESS_DELIVERY_METHODS.has(prop) || typeof value !== "function") {
        return value;
      }
      return (...args: unknown[]): unknown =>
        runAsReply(platform, (): unknown => Reflect.apply(value, target, args));
    },
  });
}

/**
 * Lets the adapter's own reply calls for a queued task use the deployment's
 * bot credentials for `platform`: reading the incoming message's context,
 * the placeholder, run progress, the reply and its retries, and system
 * notices. Everything else in the turn, such as the agent's tools, runs
 * without that grant, so a tool cannot send through the deployed bot.
 */
export function withBotReplyCredentials(
  adapter: PlatformAdapter,
  platform: string,
): PlatformAdapter {
  return new Proxy(adapter, {
    get(target, prop, receiver) {
      const value: unknown = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      if (REPLY_METHODS.has(prop)) {
        return (...args: unknown[]): unknown =>
          runAsReply(platform, (): unknown =>
            Reflect.apply(value, target, args),
          );
      }
      if (PROGRESS_METHODS.has(prop)) {
        return async (...args: unknown[]): Promise<unknown> =>
          progressWithReplyCredentials(
            await runAsReply(platform, (): unknown =>
              Reflect.apply(value, target, args),
            ),
            platform,
          );
      }
      return value;
    },
  });
}
