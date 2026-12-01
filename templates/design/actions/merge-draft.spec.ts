import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  merge: vi.fn(),
  assertAccess: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, opts: { errorCode: string }) => {
    throw Object.assign(new Error(message), { errorCode: opts.errorCode });
  },
}));
vi.mock("@agent-native/core/server", () => ({
  mergeFusionBranch: mocks.merge,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => ({ schema: {} }));
vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: vi.fn(async () => undefined),
}));
vi.mock("../server/lib/design-app-projects.js", () => ({
  requireDesignAppProjects: async () => {
    if (!(await mocks.enabled())) {
      throw Object.assign(new Error("off"), {
        errorCode: "design_app_projects_disabled",
      });
    }
  },
}));
vi.mock("../server/lib/full-app-lab.js", () => ({
  isFullAppBuildingEnabled: async () => true,
}));

import action from "./merge-draft.js";

const design = {
  title: "App",
  data: JSON.stringify({
    fusionApp: {
      projectId: "p1",
      branchName: "dev",
      draftBranchId: "b1",
      status: "ready",
    },
  }),
};

describe("merge-draft", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue({ resource: design });
  });

  it("refuses when design-app-projects is off", async () => {
    mocks.enabled.mockResolvedValue(false);

    await expect(action.run({ designId: "d1" }, {})).rejects.toMatchObject({
      errorCode: "design_app_projects_disabled",
    });
    expect(mocks.merge).not.toHaveBeenCalled();
  });

  it("merges the draft when it is on", async () => {
    mocks.enabled.mockResolvedValue(true);
    mocks.merge.mockResolvedValue({ prNumber: 7 });

    await expect(action.run({ designId: "d1" }, {})).resolves.toMatchObject({
      merged: true,
    });
    expect(mocks.merge).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "p1", branchName: "dev" }),
    );
  });
});
