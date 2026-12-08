import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertInvite: vi.fn(),
  ensure: vi.fn(),
  latest: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, opts: { errorCode: string }) => {
    throw Object.assign(new Error(message), { errorCode: opts.errorCode });
  },
}));
vi.mock("@agent-native/core/server", () => ({
  ensureFusionContainer: mocks.ensure,
  isFusionDevServerServing: async () => true,
}));
vi.mock("../server/db/index.js", () => ({
  schema: {
    designAppPreviews: {
      id: "id",
      designId: "design_id",
      createdAt: "created_at",
    },
  },
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({ orderBy: () => ({ limit: mocks.latest }) }),
      }),
    }),
  }),
}));
vi.mock("../server/lib/an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));
vi.mock("../server/lib/app-preview-access.js", () => ({
  assertPreviewInvite: mocks.assertInvite,
}));

import action from "./open-app-preview.js";

describe("open-app-preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertInvite.mockResolvedValue(undefined);
    mocks.latest.mockResolvedValue([
      { id: "new", projectId: "p1", branchName: "preview-2" },
    ]);
    mocks.ensure.mockResolvedValue({ status: "ready", url: "https://x.test" });
  });

  it("wakes the design's latest preview for an invited person", async () => {
    await expect(
      action.run({ designId: "d1", previewId: "new" }, {}),
    ).resolves.toMatchObject({ status: "ready", url: "https://x.test" });
    expect(mocks.ensure).toHaveBeenCalledWith(
      expect.objectContaining({ branchName: "preview-2" }),
    );
  });

  it("refuses an uninvited person before touching the container", async () => {
    mocks.assertInvite.mockRejectedValue(
      Object.assign(new Error("no invite"), { errorCode: "invite_required" }),
    );

    await expect(
      action.run({ designId: "d1", previewId: "new" }, {}),
    ).rejects.toMatchObject({ errorCode: "invite_required" });
    expect(mocks.ensure).not.toHaveBeenCalled();
  });

  it("refuses a replaced preview or one from another design", async () => {
    await expect(
      action.run({ designId: "d1", previewId: "old" }, {}),
    ).rejects.toMatchObject({ errorCode: "not_found" });
    expect(mocks.ensure).not.toHaveBeenCalled();
  });
});
