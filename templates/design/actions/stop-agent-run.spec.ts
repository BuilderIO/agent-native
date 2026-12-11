import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  abort: vi.fn(),
  updated: vi.fn(),
  running: vi.fn(),
  assertAccess: vi.fn(),
  fullApp: vi.fn(),
  studio: vi.fn(),
  stopped: vi.fn(),
  trackFinished: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (definition: unknown) => definition,
  fail: (message: string, options: object) => {
    throw Object.assign(new Error(message), options);
  },
}));
vi.mock("@agent-native/core/server", () => ({
  abortFusionBranchRun: mocks.abort,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => {
  const runs = { id: "id", designId: "design_id", outcome: "outcome" };
  return {
    schema: { designAppRuns: runs },
    getDb: () => ({
      select: () => ({
        from: () => ({
          where: () => ({
            orderBy: () => ({ limit: mocks.running }),
          }),
        }),
      }),
      update: (table: unknown) => {
        mocks.updated(table);
        return {
          set: () => ({ where: () => ({ returning: mocks.stopped }) }),
        };
      },
    }),
  };
});
vi.mock("../server/lib/an-studio.js", () => ({
  requireAnStudio: mocks.studio,
}));
vi.mock("../server/lib/full-app-lab.js", () => ({
  isFullAppBuildingEnabled: mocks.fullApp,
}));
vi.mock("../server/lib/app-runs.js", () => ({
  trackAppRunFinished: mocks.trackFinished,
  trackedAppRunColumns: () => ({}),
}));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));

import stopAgentRun from "./stop-agent-run.js";

const draft = {
  resource: {
    ownerEmail: "owner@example.com",
    data: {
      fusionApp: { projectId: "p", branchName: "b", draftBranchId: "d" },
    },
  },
};

const stoppedRun = {
  id: "r1",
  designId: "d1",
  kind: "interact-chat",
  requestedBy: "sam@example.com",
  startedAt: "2026-12-10T10:00:00.000Z",
  buildBatchId: null,
};

describe("stop-agent-run", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue(draft);
    mocks.abort.mockReset().mockResolvedValue({ aborted: true });
    mocks.running.mockReset().mockResolvedValue([{ id: "r1" }]);
    mocks.updated.mockReset();
    mocks.stopped.mockReset().mockResolvedValue([stoppedRun]);
    mocks.trackFinished.mockReset();
    mocks.fullApp.mockReset().mockResolvedValue(true);
    mocks.studio.mockReset().mockResolvedValue(undefined);
  });

  it("stops the turn, marks only the running run stopped, and touches nothing else", async () => {
    await expect(stopAgentRun.run({ designId: "d1" }, {})).resolves.toEqual({
      stopped: true,
    });
    expect(mocks.abort).toHaveBeenCalledWith({
      projectId: "p",
      branchName: "b",
    });
    expect(mocks.updated).toHaveBeenCalledTimes(1);
    expect(mocks.updated).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "outcome" }),
    );
    expect(mocks.trackFinished.mock.calls).toEqual([
      [stoppedRun, "owner@example.com", "stopped", undefined, false],
    ]);
  });

  it("leaves the ids out of a stop made in a private turn", async () => {
    await stopAgentRun.run({ designId: "d1" }, {
      omitFromPersistedHistory: true,
    } as never);

    expect(mocks.trackFinished.mock.calls).toEqual([
      [stoppedRun, "owner@example.com", "stopped", undefined, true],
    ]);
  });

  it("reports no finish when the run had already ended before Stop marked it", async () => {
    mocks.stopped.mockResolvedValue([]);

    await stopAgentRun.run({ designId: "d1" }, {});

    expect(mocks.trackFinished).not.toHaveBeenCalled();
  });

  it("reports nothing stopped, with the reason, and writes nothing when no turn was running", async () => {
    mocks.abort.mockResolvedValue({
      aborted: false,
      reason: "Container is not running",
    });
    await expect(stopAgentRun.run({ designId: "d1" }, {})).resolves.toEqual({
      stopped: false,
      reason: "Container is not running",
    });
    expect(mocks.updated).not.toHaveBeenCalled();
  });

  it("leaves the run log alone when Fusion refuses the stop", async () => {
    mocks.abort.mockRejectedValue(new Error("boom"));
    await expect(
      stopAgentRun.run({ designId: "d1" }, {}),
    ).rejects.toMatchObject({ errorCode: "fusion_stop_failed" });
    expect(mocks.updated).not.toHaveBeenCalled();
  });

  it.each([
    ["the flag is off", () => mocks.fullApp.mockResolvedValue(false)],
    [
      "the caller has no access",
      () => mocks.assertAccess.mockRejectedValue(new Error("No access")),
    ],
    [
      "the design has no draft",
      () => mocks.assertAccess.mockResolvedValue({ resource: { data: {} } }),
    ],
  ])("refuses before touching Fusion when %s", async (_label, arrange) => {
    arrange();
    await expect(stopAgentRun.run({ designId: "d1" }, {})).rejects.toThrow();
    expect(mocks.abort).not.toHaveBeenCalled();
  });
});
