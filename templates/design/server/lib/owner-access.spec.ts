import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  caller: vi.fn(),
  runAs: vi.fn(),
  usage: vi.fn(),
  enabled: vi.fn(),
  ownerOrg: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  fail: (message: string, options: object) => {
    throw Object.assign(new Error(message), options);
  },
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("@agent-native/core/server", () => ({
  getBuilderCreditUsage: mocks.usage,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: mocks.caller,
  runWithRequestContext: mocks.runAs,
}));
vi.mock("@agent-native/core/org", () => ({
  resolveOrgIdForEmail: mocks.ownerOrg,
}));
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));

import { assertOwnerCredits, withOwnerBuilderAccess } from "./owner-access.js";

describe("withOwnerBuilderAccess", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: { ownerEmail: "owner@example.com" },
    });
    mocks.runAs
      .mockReset()
      .mockImplementation((_ctx: object, fn: () => unknown) => fn());
    mocks.enabled.mockReset().mockResolvedValue(true);
    mocks.ownerOrg.mockReset().mockResolvedValue("org1");
  });

  it("runs an Editor's call as the Owner and still hands over the caller", async () => {
    mocks.caller.mockReturnValue("editor@example.com");
    const fn = vi.fn().mockResolvedValue("ok");
    await expect(withOwnerBuilderAccess("d1", fn)).resolves.toBe("ok");
    expect(mocks.runAs).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgId: "org1" },
      expect.any(Function),
    );
    expect(fn).toHaveBeenCalledWith("editor@example.com");
  });

  it("runs without the Owner's org when the Owner has none", async () => {
    mocks.caller.mockReturnValue("editor@example.com");
    mocks.ownerOrg.mockResolvedValue(null);
    await withOwnerBuilderAccess("d1", async () => "ok");
    expect(mocks.runAs).toHaveBeenCalledWith(
      { userEmail: "owner@example.com" },
      expect.any(Function),
    );
  });

  it("lets a Commenter through when the caller asks for that floor", async () => {
    mocks.caller.mockReturnValue("commenter@example.com");
    await withOwnerBuilderAccess("d1", async () => "ok", {
      minRole: "commenter",
    });
    expect(mocks.assertAccess).toHaveBeenCalledWith(
      "design",
      "d1",
      "commenter",
      undefined,
      expect.anything(),
    );
  });

  it("refuses a request with no signed-in user", async () => {
    mocks.caller.mockReturnValue(undefined);
    await expect(
      withOwnerBuilderAccess("d1", async () => "ok"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("does nothing new when the flag is off", async () => {
    mocks.enabled.mockResolvedValue(false);
    mocks.caller.mockReturnValue("editor@example.com");
    await expect(
      withOwnerBuilderAccess("d1", async (caller) => caller),
    ).resolves.toBe("editor@example.com");
    expect(mocks.assertAccess).not.toHaveBeenCalled();
    expect(mocks.runAs).not.toHaveBeenCalled();
  });

  it("keeps the Owner's own call as it is", async () => {
    mocks.caller.mockReturnValue("Owner@example.com");
    await withOwnerBuilderAccess("d1", async () => "ok");
    expect(mocks.runAs).not.toHaveBeenCalled();
  });

  it("refuses someone below the required role", async () => {
    mocks.caller.mockReturnValue("guest@example.com");
    mocks.assertAccess.mockRejectedValue(new Error("Requires editor role"));
    const fn = vi.fn();
    await expect(withOwnerBuilderAccess("d1", fn)).rejects.toThrow("editor");
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("assertOwnerCredits", () => {
  it("stops a run when the Owner is out of credits and says when they reset", async () => {
    mocks.usage.mockResolvedValue({
      quota: { remaining: 0, period: "daily" },
    });
    await expect(assertOwnerCredits()).rejects.toMatchObject({
      errorCode: "credits_exhausted",
      message: expect.stringContaining("every day"),
    });
  });

  it("refuses when the Owner has no Builder connection to read", async () => {
    mocks.usage.mockResolvedValue(null);
    await expect(assertOwnerCredits()).rejects.toMatchObject({
      errorCode: "builder_owner_not_connected",
    });
  });

  it("lets a run through while credits remain", async () => {
    mocks.usage.mockResolvedValue({
      quota: { remaining: 3, period: "monthly" },
    });
    await expect(assertOwnerCredits()).resolves.toBeUndefined();
  });
});
