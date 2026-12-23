import { expect, it } from "vitest";

import { draftClaimsAnalyticsMetrics } from "./real-data-actions";

it.each([
  ["SELECT category FROM events WHERE EXISTS (SELECT 1 FROM events)", false],
  [
    "SELECT category FROM events WHERE value IN (SELECT 1 UNION ALL SELECT 2)",
    false,
  ],
  ['SELECT 42 "signups"', true],
  ["SELECT 42 \`signups\`", true],
] as const)(
  "checks result projections separately from predicates in %s",
  (sql, expected) => {
    expect(draftClaimsAnalyticsMetrics("~~~sql\n" + sql + "\n~~~")).toBe(
      expected,
    );
  },
);
