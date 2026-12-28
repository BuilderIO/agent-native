import { expect, it } from "vitest";

import { canWriteSharedJob } from "./job-write-policy.js";

it("binds a shared job file to its writer", () => {
  const job =
    "---\ncreatedBy: alice@example.test\nrunAs: creator\n---\nReview.";
  expect(canWriteSharedJob("jobs/a.md", job, "ALICE@example.test")).toBe(true);
  expect(canWriteSharedJob("/jobs/a.md", job, "bob@example.test")).toBe(false);
  expect(canWriteSharedJob("jobs/a.md", "", "alice@example.test")).toBe(false);
  expect(canWriteSharedJob("notes/a.md", "Note", "bob@example.test")).toBe(
    true,
  );
});
