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

  it("keeps the request in the recording's persisted org", async () => {
    mockRows.rows = [{ orgId: "org-b" }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-b"),
    ).resolves.toBe("org-b");
  });

  it("refuses to move a request into another org or personal scope", async () => {
    mockRows.rows = [{ orgId: "org-b" }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", undefined),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("keeps a personal recording personal when the request is personal", async () => {
    mockRows.rows = [{ orgId: null }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", undefined),
    ).resolves.toBeUndefined();
  });

  it("falls back to the request org only when there is no such recording", async () => {
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).resolves.toBe("org-a");
  });
});
