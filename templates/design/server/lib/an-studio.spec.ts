import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: vi.fn(),
  getSetting: vi.fn(),
  putSetting: vi.fn(),
  rows: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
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
  mocks.rows.mockReset().mockReturnValue([]);
});

// oracle-change: the gate now reads the design's Fusion app instead of marking owners existing
const app = (studio?: true) =>
  JSON.stringify({
    fusionApp: {
      projectId: "p",
      branchName: "b",
      ...(studio ? { studio } : {}),
    },
  });

describe("isAnStudioEnabled", () => {
  it("follows only the flag when no design is given", async () => {
    await expect(isAnStudioEnabled()).resolves.toBe(true);
    mocks.flag.mockResolvedValue(false);
    await expect(isAnStudioEnabled()).resolves.toBe(false);
    expect(mocks.getSetting).not.toHaveBeenCalled();
  });

  it("asks about the design's owner, not the viewer", async () => {
    mocks.rows.mockReturnValue([
      { email: "owner@example.com", orgId: "owner-org", data: null },
    ]);
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(true);
    expect(mocks.flag).toHaveBeenCalledWith({
      userEmail: "owner@example.com",
      orgId: "owner-org",
    });
  });

  it("keeps an app made before Studio on Builder unless the owner is new", async () => {
    const owner = { email: "owner@example.com", orgId: null };
    mocks.rows.mockImplementation(() => [{ ...owner, data: app() }]);
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(false);
    mocks.getSetting.mockResolvedValue({ isNew: true });
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(true);
    mocks.getSetting.mockResolvedValue(null);
    mocks.rows.mockImplementation(() => [{ ...owner, data: app(true) }]);
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(true);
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
