import { z } from "zod";

import type { CacheDriver } from "../cache/types.js";

const DRIVER_METHODS = ["get", "set", "delete", "clear"] as const;

function isCacheDriver(value: unknown): value is CacheDriver {
  const candidate = value as Partial<Record<string, unknown>> | null;
  return (
    typeof candidate?.id === "string" &&
    DRIVER_METHODS.every((method) => typeof candidate[method] === "function")
  );
}

export const cacheConfig = z.object({
  driver: z
    .custom<CacheDriver>(isCacheDriver, {
      message:
        "cache.driver must be a CacheDriver: an object with a string id and get, set, delete, and clear methods",
    })
    .optional()
    .meta({
      doc: "Driver that stores caches defined with `shared: true`, such as a Redis or Valkey driver, so every instance shares their entries. Unset keeps every cache in its own process.",
    }),
});
