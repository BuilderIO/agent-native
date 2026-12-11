import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRows = vi.hoisted(() => ({
  rows: [] as Array<{ orgId: string | null }>,
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => args,
  eq: (column: unknown, value: unknown) => ({ column, value }),
}));
vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: () => {
      const builder = {
        from: () => builder,
        where: async () => mockRows.rows,
      };
      return builder;
    },
  }),
  schema: {
    recordings: { id: "id", ownerEmail: "ownerEmail", orgId: "orgId" },
  },
}));
vi.mock("./recordings.js", () => ({ ownerEmailMatches: () => "owner-match" }));

import { recordingStateOrgId } from "./recording-state-org";

describe("recordingStateOrgId", () => {
  beforeEach(() => {
    mockRows.rows = [];
  });

  it("uses the recording's persisted org, not the request's", async () => {
    mockRows.rows = [{ orgId: "org-b" }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).resolves.toBe("org-b");
  });

  it("keeps a personal recording personal even when the request has an org", async () => {
    mockRows.rows = [{ orgId: null }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).resolves.toBeUndefined();
  });

  it("falls back to the request org only when there is no such recording", async () => {
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).resolves.toBe("org-a");
  });
});
