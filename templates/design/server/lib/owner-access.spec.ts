import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  caller: vi.fn(),
  runAs: vi.fn(),
  usage: vi.fn(),
  enabled: vi.fn(),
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
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));

import { assertOwnerCredits, withOwnerBuilderAccess } from "./owner-access.js";

describe("withOwnerBuilderAccess", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: { ownerEmail: "owner@example.com", orgId: "org1" },
    });
    mocks.runAs
      .mockReset()
      .mockImplementation((_ctx: object, fn: () => unknown) => fn());
    mocks.enabled.mockReset().mockResolvedValue(true);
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

  it("lets a run through while credits remain", async () => {
    mocks.usage.mockResolvedValue({
      quota: { remaining: 3, period: "monthly" },
    });
    await expect(assertOwnerCredits()).resolves.toBeUndefined();
  });
});
