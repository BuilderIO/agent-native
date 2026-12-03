import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: vi.fn(),
  owners: [] as Array<{ userEmail: string; orgId: string | null }>,
}));

vi.mock("@agent-native/core/server", () => ({
  isAnStudioFlagEnabled: mocks.flag,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "viewer@example.com",
  getRequestOrgId: () => "viewer-org",
}));
vi.mock("../db/index.js", () => {
  const chain = {
    from: () => chain,
    where: () => chain,
    limit: async () => mocks.owners,
  };
  return {
    getDb: () => ({ select: () => chain }),
    schema: { designs: { id: "id", ownerEmail: "o", orgId: "g" } },
  };
});

const { isAnStudioEnabled, requireAnStudio } = await import("./an-studio.js");

describe("isAnStudioEnabled", () => {
  beforeEach(() => {
    mocks.flag.mockReset();
    mocks.owners = [];
  });

  it("asks about the design's owner, not the viewer", async () => {
    mocks.owners = [{ userEmail: "owner@example.com", orgId: "owner-org" }];
    mocks.flag.mockResolvedValue(true);
    await expect(isAnStudioEnabled("design-1")).resolves.toBe(true);
    expect(mocks.flag).toHaveBeenCalledWith({
      userEmail: "owner@example.com",
      orgId: "owner-org",
    });
  });

  it("is off for a missing design and refuses with an_studio_disabled", async () => {
    mocks.flag.mockResolvedValue(true);
    await expect(isAnStudioEnabled("gone")).resolves.toBe(false);
    expect(mocks.flag).not.toHaveBeenCalled();
    await expect(requireAnStudio("gone")).rejects.toMatchObject({
      errorCode: "an_studio_disabled",
    });
  });
});
