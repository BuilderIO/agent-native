import { describe, expect, it } from "vitest";

import { CONTEXT_XRAY_MIGRATIONS } from "./migrations.js";

describe("CONTEXT_XRAY_MIGRATIONS", () => {
  it("widens the directive timestamps on Postgres so millisecond times fit", () => {
    const widen = CONTEXT_XRAY_MIGRATIONS.find(
      (entry) => entry.version === 1204,
    );
    expect(widen?.name).toBe("context-directives-widen-millisecond-timestamps");
    expect(widen?.sql).toEqual({
      postgres: expect.stringMatching(
        /ALTER TABLE context_directives\s+ALTER COLUMN created_at TYPE BIGINT;[\s\S]*ALTER TABLE context_directives\s+ALTER COLUMN updated_at TYPE BIGINT\s*$/,
      ),
    });
  });
});
