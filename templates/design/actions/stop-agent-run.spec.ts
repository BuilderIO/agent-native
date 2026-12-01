import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  abort: vi.fn(),
  update: vi.fn(),
  assertAccess: vi.fn(),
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
vi.mock("../server/db/index.js", () => ({
  schema: { designAppRuns: { designId: "design_id", outcome: "outcome" } },
  getDb: () => ({
    update: () => ({
      set: () => ({ where: () => ({ returning: mocks.update }) }),
    }),
  }),
}));
vi.mock("../server/lib/an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));

import stopAgentRun from "./stop-agent-run.js";

describe("stop-agent-run", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: {
        data: {
          fusionApp: { projectId: "p", branchName: "b", draftBranchId: "d" },
        },
      },
    });
    mocks.abort.mockReset().mockResolvedValue({ aborted: true });
    mocks.update.mockReset().mockResolvedValue([{ id: "r1" }]);
  });

  it("stops the turn and marks the running run stopped", async () => {
    await expect(stopAgentRun.run({ designId: "d1" }, {})).resolves.toEqual({
      stopped: true,
    });
    expect(mocks.abort).toHaveBeenCalledWith({
      projectId: "p",
      branchName: "b",
    });
  });

  it("leaves the run log alone when Fusion refuses the stop", async () => {
    mocks.abort.mockRejectedValue(new Error("boom"));
    await expect(
      stopAgentRun.run({ designId: "d1" }, {}),
    ).rejects.toMatchObject({
      errorCode: "fusion_stop_failed",
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
