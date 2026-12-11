import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  createPreview: vi.fn(),
  archive: vi.fn(),
  insert: vi.fn(),
  older: vi.fn(),
  deleteRows: vi.fn(),
  track: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, opts: { errorCode: string }) => {
    throw Object.assign(new Error(message), { errorCode: opts.errorCode });
  },
}));
vi.mock("@agent-native/core/server", () => ({
  createFusionPreviewBranch: mocks.createPreview,
  archiveFusionBranch: mocks.archive,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "owner@example.com",
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => ({
  schema: {
    designAppPreviews: {
      id: "id",
      designId: "design_id",
      branchId: "branch_id",
    },
  },
  getDb: () => ({
    insert: () => ({ values: mocks.insert }),
    select: () => ({ from: () => ({ where: mocks.older }) }),
    delete: () => ({ where: mocks.deleteRows }),
  }),
}));
vi.mock("../server/lib/an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("../server/lib/design-tracking.js", () => ({
  trackDesign: mocks.track,
}));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));

import action from "./create-app-preview.js";

const design = {
  data: JSON.stringify({
    fusionApp: {
      projectId: "p1",
      branchName: "dev",
      draftBranchId: "b1",
      status: "ready",
    },
  }),
};

describe("create-app-preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue({ resource: design });
    mocks.createPreview.mockResolvedValue({
      projectId: "p1",
      branchName: "preview-2",
      branchId: "pb2",
      commit: "a".repeat(40),
      commitConfirmed: true,
    });
    mocks.older.mockResolvedValue([]);
  });

  it("refuses someone who cannot edit the design", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));

    await expect(action.run({ designId: "d1" }, {})).rejects.toThrow(
      "forbidden",
    );
    expect(mocks.createPreview).not.toHaveBeenCalled();
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("pins the draft and retires the older preview", async () => {
    mocks.older.mockResolvedValue([{ id: "old", branchId: "pb1" }]);
    mocks.archive.mockResolvedValue(undefined);

    const result = await action.run({ designId: "d1" }, {});

    expect(mocks.createPreview).toHaveBeenCalledWith(
      { projectId: "p1", branchName: "dev" },
      expect.objectContaining({ createdVia: "design-preview" }),
    );
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ commitHash: "a".repeat(40) }),
    );
    expect(mocks.archive).toHaveBeenCalledWith("pb1");
    expect(mocks.deleteRows).toHaveBeenCalled();
    expect(result.sharePath).toBe(`/share/d1/${result.previewId}`);
    expect(mocks.track.mock.calls).toEqual([
      [
        "app_preview_shared",
        { output_id: "d1", output_type: "design", ms: expect.any(Number) },
        {},
      ],
    ]);
  });

  it("leaves the app id out of a private turn's share event", async () => {
    await action.run({ designId: "d1" }, { omitFromPersistedHistory: true });

    expect(mocks.track.mock.calls).toEqual([
      [
        "app_preview_shared",
        { output_type: "design", ms: expect.any(Number) },
        { omitFromPersistedHistory: true },
      ],
    ]);
  });

  it("keeps an older preview that could not be archived", async () => {
    mocks.older.mockResolvedValue([{ id: "old", branchId: "pb1" }]);
    mocks.archive.mockRejectedValue(new Error("busy"));

    await action.run({ designId: "d1" }, {});

    expect(mocks.deleteRows).not.toHaveBeenCalled();
  });
});
