import { describe, expect, it } from "vitest";

import { hasRecurringSweepHandler } from "../jobs/sweep-hooks.js";
import { createPostgresCacheDriver } from "./postgres-driver.js";

describe("postgres cache driver", () => {
  it("adds the expiry sweep when the first Postgres cache is created, not when the module loads", () => {
    expect(hasRecurringSweepHandler("framework-cache-expiry")).toBe(false);

    createPostgresCacheDriver();

    expect(hasRecurringSweepHandler("framework-cache-expiry")).toBe(true);
  });
});
