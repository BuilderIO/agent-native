import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  caller: vi.fn(),
  runAsService: vi.fn(),
  usage: vi.fn(),
  enabled: vi.fn(),
  serviceUserId: vi.fn(),
  record: vi.fn(),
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
  runAsAnStudioServiceAccount: mocks.runAsService,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: mocks.caller,
}));
vi.mock("./an-studio-account.js", () => ({
  recordAnStudioAccount: mocks.record,
  serviceAccountUserId: mocks.serviceUserId,
}));
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));

import { assertOwnerCredits, withOwnerBuilderAccess } from "./owner-access.js";

describe("withOwnerBuilderAccess", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: { ownerEmail: "owner@example.com" },
    });
    mocks.runAsService
      .mockReset()
      .mockImplementation((_id: string, fn: () => unknown) => fn());
    mocks.enabled.mockReset().mockResolvedValue(true);
    mocks.serviceUserId.mockReset().mockResolvedValue("an_user_1");
    mocks.record.mockReset();
  });

  it("runs a new owner's app as the service account with the owner's id and still hands over the caller", async () => {
    mocks.caller.mockReturnValue("editor@example.com");
    const fn = vi.fn().mockResolvedValue("ok");
    await expect(withOwnerBuilderAccess("d1", fn)).resolves.toBe("ok");
    expect(mocks.serviceUserId).toHaveBeenCalledWith("owner@example.com");
    expect(mocks.runAsService).toHaveBeenCalledWith(
      "an_user_1",
      expect.any(Function),
    );
    expect(fn).toHaveBeenCalledWith("editor@example.com");
  });

  it("leaves an existing Builder user's app on their own credential", async () => {
    mocks.caller.mockReturnValue("editor@example.com");
    mocks.serviceUserId.mockResolvedValue(null);
    await expect(
      withOwnerBuilderAccess("d1", async (caller) => caller),
    ).resolves.toBe("editor@example.com");
    expect(mocks.runAsService).not.toHaveBeenCalled();
  });

  it("records the account only on the owner's own visit", async () => {
    mocks.caller.mockReturnValue("editor@example.com");
    await withOwnerBuilderAccess("d1", async () => "ok");
    expect(mocks.record).not.toHaveBeenCalled();
    mocks.caller.mockReturnValue("Owner@example.com");
    await withOwnerBuilderAccess("d1", async () => "ok");
    expect(mocks.record).toHaveBeenCalledOnce();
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
    expect(mocks.runAsService).not.toHaveBeenCalled();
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
