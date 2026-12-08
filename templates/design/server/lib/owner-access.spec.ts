import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  caller: vi.fn(),
  authUserId: vi.fn(),
  runAsService: vi.fn(),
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
  runAsAnStudioServiceAccount: mocks.runAsService,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: mocks.caller,
  getRequestContext: () => ({ authUserId: mocks.authUserId() }),
}));
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));

import { withOwnerBuilderAccess } from "./owner-access.js";

describe("withOwnerBuilderAccess", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: { ownerEmail: "owner@example.com" },
    });
    mocks.runAsService
      .mockReset()
      .mockImplementation((_id: string, fn: () => unknown) => fn());
    mocks.enabled.mockReset().mockResolvedValue(true);
    mocks.authUserId.mockReset().mockReturnValue("an_user_1");
    mocks.caller.mockReset().mockReturnValue("editor@example.com");
  });

  it("runs any user's call as the service account with their own id and hands over the caller", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    await expect(withOwnerBuilderAccess("d1", fn)).resolves.toBe("ok");
    expect(mocks.runAsService).toHaveBeenCalledWith(
      "an_user_1",
      expect.any(Function),
    );
    expect(fn).toHaveBeenCalledWith("editor@example.com");
  });

  it("refuses a request with no signed-in user", async () => {
    mocks.authUserId.mockReturnValue(undefined);
    await expect(
      withOwnerBuilderAccess("d1", async () => "ok"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("refuses someone below the required role", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("Requires editor role"));
    const fn = vi.fn();
    await expect(withOwnerBuilderAccess("d1", fn)).rejects.toThrow("editor");
    expect(fn).not.toHaveBeenCalled();
  });

  it("does nothing new when the flag is off", async () => {
    mocks.enabled.mockResolvedValue(false);
    await expect(
      withOwnerBuilderAccess("d1", async (caller) => caller),
    ).resolves.toBe("editor@example.com");
    expect(mocks.assertAccess).not.toHaveBeenCalled();
    expect(mocks.runAsService).not.toHaveBeenCalled();
  });
});
