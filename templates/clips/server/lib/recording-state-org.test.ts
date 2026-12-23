import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRows = vi.hoisted(() => ({
  error: null as Error | null,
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
        where: async () => {
          if (mockRows.error) throw mockRows.error;
          return mockRows.rows;
        },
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
    mockRows.error = null;
  });

  it("does not infer a personal recording when its lookup fails", async () => {
    const error = new Error("Recording lookup unavailable");
    mockRows.error = error;
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", null),
    ).rejects.toBe(error);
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
      recordingStateOrgId("rec-1", "owner@example.com", null),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("keeps a personal recording personal when the request is personal", async () => {
    mockRows.rows = [{ orgId: null }];
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", null),
    ).resolves.toBeNull();
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it.each([
    { rows: [], label: "missing" },
    { rows: [{ orgId: null }], label: "personal" },
    { rows: [{ orgId: "org-a" }], label: "organization" },
  ])(
    "denies an unresolved request for a $label recording",
    async ({ rows }) => {
      mockRows.rows = rows;
      await expect(
        recordingStateOrgId("rec-1", "owner@example.com", undefined),
      ).rejects.toMatchObject({ statusCode: 503 });
    },
  );

  it("does not establish a personal mailbox without a matching recording", async () => {
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", null),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("falls back to the request org only when there is no such recording", async () => {
    await expect(
      recordingStateOrgId("rec-1", "owner@example.com", "org-a"),
    ).resolves.toBe("org-a");
  });
});
