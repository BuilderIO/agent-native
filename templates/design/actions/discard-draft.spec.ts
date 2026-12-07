import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string) => {
    throw new Error(message);
  },
}));
vi.mock("@agent-native/core/server", () => ({
  archiveFusionBranch: mocks.archive,
  createFusionBranch: mocks.create,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: async () => ({
    resource: {
      id: "d1",
      data: JSON.stringify({
        fusionApp: {
          projectId: "p1",
          branchName: "main",
          draftBranchId: "old",
          status: "ready",
          updatedAt: "t1",
        },
      }),
    },
  }),
}));
vi.mock("../server/db/index.js", () => ({ schema: { designs: {} } }));
vi.mock("../server/lib/an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("../server/lib/app-runs.js", () => ({
  assertNoRunningAppRun: vi.fn(),
}));
vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: vi.fn(),
}));
vi.mock("../server/lib/full-app-lab.js", () => ({
  isFullAppBuildingEnabled: async () => true,
}));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));

import action from "./discard-draft.js";

describe("discard-draft", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.archive.mockResolvedValue(undefined);
    mocks.create.mockResolvedValue({ branchId: "new", branchName: "draft-2" });
  });

  it("archives the old draft before creating the next branch", async () => {
    await expect(action.run({ designId: "d1" }, {})).resolves.toMatchObject({
      branchName: "draft-2",
    });
    expect(mocks.archive).toHaveBeenCalledWith("old");
    expect(mocks.archive.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0],
    );
  });

  it("retries past an old draft that an earlier attempt already archived", async () => {
    mocks.archive.mockRejectedValue(new Error("Branch is already archived"));
    await expect(action.run({ designId: "d1" }, {})).resolves.toMatchObject({
      branchName: "draft-2",
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("creates no next branch when archiving the old draft fails", async () => {
    mocks.archive.mockRejectedValue(new Error("archive failed"));
    await expect(action.run({ designId: "d1" }, {})).rejects.toThrow();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
