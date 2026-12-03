import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: vi.fn(),
  getSetting: vi.fn(),
  putSetting: vi.fn(),
  hasBuilder: vi.fn(),
  rows: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  canAuthorizeBuilderApiRequest: mocks.hasBuilder,
  isAnStudioFlagEnabled: mocks.flag,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "user@example.com",
  getRequestOrgId: () => null,
}));
vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getSetting,
  putUserSetting: mocks.putSetting,
}));
vi.mock("../db/index.js", () => {
  const chain = {
    from: () => chain,
    where: () => chain,
    limit: async () => mocks.rows(),
  };
  return {
    getDb: () => ({ select: () => chain }),
    schema: {
      designs: { id: "id", ownerEmail: "o", orgId: "g", data: "data" },
    },
  };
});

const { isAnStudioEnabled, requireAnStudio } = await import("./an-studio.js");

beforeEach(() => {
  mocks.flag.mockReset().mockResolvedValue(true);
  mocks.getSetting.mockReset().mockResolvedValue(null);
  mocks.putSetting.mockReset();
  mocks.hasBuilder.mockReset().mockResolvedValue(false);
  mocks.rows.mockReset().mockReturnValue([]);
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

  it("asks about the design's owner, not the viewer", async () => {
    mocks.rows.mockReturnValue([
      { userEmail: "owner@example.com", orgId: "owner-org" },
    ]);
    mocks.getSetting.mockResolvedValue({ isNew: true });
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(true);
    expect(mocks.flag).toHaveBeenCalledWith({
      userEmail: "owner@example.com",
      orgId: "owner-org",
    });
    expect(mocks.getSetting).toHaveBeenCalledWith(
      "owner@example.com",
      "an-studio-new-user",
    );
    expect(mocks.putSetting).not.toHaveBeenCalled();
  });

  it("is off for a missing design and refuses with an_studio_disabled", async () => {
    await expect(isAnStudioEnabled("gone")).resolves.toBe(false);
    expect(mocks.flag).not.toHaveBeenCalled();
    await expect(requireAnStudio("gone")).rejects.toMatchObject({
      errorCode: "an_studio_disabled",
    });
  });
});
