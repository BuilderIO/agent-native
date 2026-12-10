import { z } from "zod";

import type { CacheDriver } from "../cache/types.js";

export const cacheConfig = z.object({
  driver: z.custom<CacheDriver>().optional().meta({
    doc: "Driver that stores caches defined with `shared: true`, such as a Redis or Valkey driver, so every instance shares their entries. Unset keeps every cache in its own process.",
  }),
});
