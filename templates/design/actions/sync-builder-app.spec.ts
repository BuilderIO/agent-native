import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ensure: vi.fn(),
  assertAccess: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string) => {
    throw new Error(message);
  },
}));
vi.mock("@agent-native/core/server", () => ({
  ensureFusionContainer: mocks.ensure,
  isFusionDevServerServing: async () => true,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("drizzle-orm", () => ({
  and: vi.fn(),
  count: vi.fn(),
  eq: vi.fn(),
}));
vi.mock("../server/db/index.js", () => ({
  schema: { designs: {}, designFusionEdits: {} },
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => [{ value: 0 }] }) }),
  }),
}));
vi.mock("../server/lib/app-events.js", () => ({ trackAppRunning: vi.fn() }));
vi.mock("../server/lib/create-design-app-project.js", () => ({
  sendPendingFirstPrompt: vi.fn(),
}));
vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: vi.fn(),
}));
vi.mock("../server/lib/full-app-lab.js", () => ({
  isFullAppBuildingEnabled: async () => true,
}));
vi.mock("../server/lib/fusion-screens.js", () => ({
  DEFAULT_FUSION_SCREEN_HEIGHT: 800,
  DEFAULT_FUSION_SCREEN_WIDTH: 1280,
  upsertFusionScreens: vi.fn(),
}));
vi.mock("../server/lib/owner-access.js", () => ({
  withOwnerBuilderAccess: (_id: string, fn: () => Promise<unknown>) => fn(),
}));

import action from "./sync-builder-app.js";

const building = {
  id: "d1",
  ownerEmail: "a@example.com",
  data: JSON.stringify({
    fusionApp: {
      projectId: "p1",
      branchName: "main",
      status: "building",
      updatedAt: "t1",
    },
  }),
};

describe("sync-builder-app wake", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue({ resource: building });
  });

  it("does not wake the container for a background poll", async () => {
    await expect(
      action.run({ designId: "d1", wake: false }, {}),
    ).resolves.toMatchObject({ status: "building", pendingEditCount: 0 });
    expect(mocks.ensure).not.toHaveBeenCalled();
  });

  it("wakes the container when the designer opens the app", async () => {
    mocks.ensure.mockResolvedValue({
      status: "error",
      errorSource: "request",
      message: "no credentials",
    });
    await expect(
      action.run({ designId: "d1", wake: true }, {}),
    ).resolves.toMatchObject({ status: "error", message: "no credentials" });
    expect(mocks.ensure).toHaveBeenCalledTimes(1);
  });
});
