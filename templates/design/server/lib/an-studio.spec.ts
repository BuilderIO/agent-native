import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: vi.fn(),
  getSetting: vi.fn(),
  putSetting: vi.fn(),
  hasBuilder: vi.fn(),
  ownedApps: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({ fail: vi.fn() }));
vi.mock("@agent-native/core/feature-flags", () => ({
  evaluateFeatureFlag: mocks.flag,
}));
vi.mock("@agent-native/core/feature-flags/registry", () => ({
  AN_STUDIO_FLAG: { key: "an-studio" },
}));
vi.mock("@agent-native/core/server", () => ({
  canAuthorizeBuilderApiRequest: mocks.hasBuilder,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "user@example.com",
  getRequestOrgId: () => null,
}));
vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getSetting,
  putUserSetting: mocks.putSetting,
}));
vi.mock("drizzle-orm", () => ({ and: vi.fn(), eq: vi.fn(), like: vi.fn() }));
vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({ limit: () => Promise.resolve(mocks.ownedApps()) }),
      }),
    }),
  }),
  schema: { designs: { id: "id", ownerEmail: "ownerEmail", data: "data" } },
}));

import { isAnStudioEnabled } from "./an-studio.js";

beforeEach(() => {
  mocks.flag.mockReset().mockResolvedValue(true);
  mocks.getSetting.mockReset().mockResolvedValue(null);
  mocks.putSetting.mockReset();
  mocks.hasBuilder.mockReset().mockResolvedValue(false);
  mocks.ownedApps.mockReset().mockReturnValue([]);
});

describe("isAnStudioEnabled", () => {
  it("records a user with no Builder credential and no app as new", async () => {
    await expect(isAnStudioEnabled()).resolves.toBe(true);
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "user@example.com",
      "an-studio-new-user",
      { isNew: true },
    );
  });

  it("records a user who already connected Builder as not new", async () => {
    mocks.hasBuilder.mockResolvedValue(true);
    await expect(isAnStudioEnabled()).resolves.toBe(false);
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "user@example.com",
      "an-studio-new-user",
      { isNew: false },
    );
  });

  it("never re-checks a recorded user, even after Builder is disconnected", async () => {
    mocks.getSetting.mockResolvedValue({ isNew: false });
    await expect(isAnStudioEnabled()).resolves.toBe(false);
    expect(mocks.hasBuilder).not.toHaveBeenCalled();
    expect(mocks.putSetting).not.toHaveBeenCalled();
  });

  it("records nothing while the flag is off", async () => {
    mocks.flag.mockResolvedValue(false);
    await expect(isAnStudioEnabled()).resolves.toBe(false);
    expect(mocks.getSetting).not.toHaveBeenCalled();
  });
});
