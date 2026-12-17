import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  appStateCompareAndSet: vi.fn(),
  appStateGet: vi.fn(),
  exportRun: vi.fn(),
  runWithRequestContext: vi.fn(),
  select: vi.fn(),
  writeAppState: vi.fn(),
}));

vi.mock("@agent-native/core/application-state", () => ({
  appStateCompareAndSet: mocks.appStateCompareAndSet,
  appStateGet: mocks.appStateGet,
  appStateSessionIdForUser: (email: string, orgId?: string | null) =>
    `scope:${orgId ?? "personal"}:${email.trim().toLowerCase()}`,
  writeAppState: mocks.writeAppState,
}));

vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));

vi.mock("@agent-native/core/server", () => ({
  runWithRequestContext: mocks.runWithRequestContext,
}));

vi.mock("drizzle-orm", () => ({
  and: (...values: unknown[]) => values,
  eq: (...values: unknown[]) => values,
  isNull: (value: unknown) => value,
  sql: vi.fn(),
}));

vi.mock("../../actions/export-to-brain.js", () => ({
  default: { run: mocks.exportRun },
}));

vi.mock("../db/index.js", () => ({
  getDb: () => ({ select: mocks.select }),
  schema: {
    recordings: {
      id: "recordings.id",
      orgId: "recordings.orgId",
      ownerEmail: "recordings.ownerEmail",
      status: "recordings.status",
      trashedAt: "recordings.trashedAt",
    },
  },
}));

vi.mock("../lib/recordings.js", () => ({
  ownerEmailMatches: (...values: unknown[]) => values,
}));

vi.mock("../lib/rich-track-recovery.js", () => ({
  recoverIdleTrackUploads: vi.fn(),
}));

import { runBrainExportSweepOnce } from "./brain-export.js";

function queryResult(result: unknown) {
  const promise = Promise.resolve(result);
  const query: Record<string, unknown> = {
    from: () => query,
    where: () => query,
    limit: () => promise,
    then: promise.then.bind(promise),
  };
  return query;
}

describe("Brain export recovery sweep", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.runWithRequestContext.mockImplementation(
      async (_context, callback: () => Promise<unknown>) => callback(),
    );
    mocks.appStateCompareAndSet.mockResolvedValue(true);
  });

  it("bounds pending work and records an attempt when an item throws", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            id: "recent-recording",
            owner_email: "person@example.com",
            org_id: "org-example",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            session_id: "scope:org-example:person@example.com",
            key: "clips-brain-export-recording-1",
            value: JSON.stringify({
              recordingId: "recording-1",
              status: "pending",
              attempts: 0,
              updatedAt: "2026-07-22T00:00:00.000Z",
              nextAttemptAt: "2026-07-22T00:00:00.000Z",
            }),
          },
        ],
      });
    mocks.select.mockReturnValue(
      queryResult([{ ownerEmail: "person@example.com", orgId: "org-example" }]),
    );
    mocks.exportRun.mockRejectedValue(new Error("unexpected failure"));

    await runBrainExportSweepOnce();

    expect(mocks.execute).toHaveBeenNthCalledWith(1, {
      sql: expect.stringContaining("NOT EXISTS"),
      args: ["ready", expect.any(String), "ready", "clips-brain-export-", 20],
    });
    expect(mocks.execute).toHaveBeenNthCalledWith(2, {
      sql: expect.stringContaining("ORDER BY updated_at ASC LIMIT $4"),
      args: [
        "clips-brain-export-%",
        '%"status":"pending"%',
        '%"status":"failed"%',
        4,
      ],
    });
    expect(mocks.writeAppState).toHaveBeenCalledWith(
      "clips-brain-export-recent-recording",
      expect.objectContaining({
        recordingId: "recent-recording",
        status: "pending",
        attempts: 0,
      }),
    );
    expect(mocks.exportRun).toHaveBeenCalledWith({
      recordingId: "recording-1",
      retryAttempt: 1,
    });
    expect(mocks.writeAppState).toHaveBeenCalledWith(
      "clips-brain-export-recording-1",
      expect.objectContaining({
        status: "failed",
        attempts: 1,
        reason: "brain-export-worker-failed",
        nextAttemptAt: expect.any(String),
      }),
    );
  });

  it("moves a verified legacy marker into its owner's persisted organization", async () => {
    const pending = {
      recordingId: "recording-1",
      status: "pending",
      attempts: 0,
      updatedAt: "2026-07-22T00:00:00.000Z",
      nextAttemptAt: "2026-07-22T00:00:00.000Z",
    };
    mocks.execute.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [
        {
          session_id: "person@example.com",
          key: "clips-brain-export-recording-1",
          value: JSON.stringify(pending),
        },
      ],
    });
    mocks.select.mockReturnValue(
      queryResult([{ ownerEmail: "person@example.com", orgId: "org-example" }]),
    );

    await runBrainExportSweepOnce();

    expect(mocks.exportRun).not.toHaveBeenCalled();
    expect(mocks.appStateCompareAndSet).toHaveBeenNthCalledWith(
      1,
      "scope:org-example:person@example.com",
      "clips-brain-export-recording-1",
      null,
      pending,
    );
    expect(mocks.appStateCompareAndSet).toHaveBeenNthCalledWith(
      2,
      "person@example.com",
      "clips-brain-export-recording-1",
      pending,
      null,
    );
  });

  it("never exports from another org's state row for the same owner and recording", async () => {
    const pending = JSON.stringify({
      recordingId: "recording-1",
      status: "pending",
      attempts: 0,
      updatedAt: "2026-07-22T00:00:00.000Z",
      nextAttemptAt: "2026-07-22T00:00:00.000Z",
    });
    mocks.execute.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [
        {
          session_id: "scope:org-other:person@example.com",
          key: "clips-brain-export-recording-1",
          value: pending,
        },
        {
          session_id: "person@example.com",
          key: "clips-brain-export-recording-1",
          value: pending,
        },
      ],
    });
    mocks.select.mockReturnValue(
      queryResult([{ ownerEmail: "person@example.com", orgId: "org-example" }]),
    );

    await runBrainExportSweepOnce();

    expect(mocks.exportRun).not.toHaveBeenCalled();
    expect(mocks.writeAppState).not.toHaveBeenCalled();
  });
});
