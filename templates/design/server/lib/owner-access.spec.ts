import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  caller: vi.fn(),
  owner: vi.fn(),
  getKey: vi.fn(),
  context: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  fail: (message: string, options: object) => {
    throw Object.assign(new Error(message), options);
  },
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("@agent-native/core/server", () => {
  class AnStudioAccountError extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  }
  return { AnStudioAccountError, getAnStudioKey: mocks.getKey };
});
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: mocks.caller,
  getRequestContext: () => ({ userEmail: mocks.caller() }),
  runWithRequestContext: (ctx: unknown, fn: () => unknown) => {
    mocks.context(ctx);
    return fn();
  },
}));
vi.mock("./an-studio.js", () => ({
  getAnStudioOwner: mocks.owner,
}));

import { AnStudioAccountError } from "@agent-native/core/server";

import { withOwnerBuilderAccess } from "./owner-access.js";

const owner = { email: "owner@example.com", orgId: "org1" };
const key = { privateKey: "k", spaceId: "s", builderUserId: "b" };

describe("withOwnerBuilderAccess", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({});
    mocks.owner.mockReset().mockResolvedValue(owner);
    mocks.getKey.mockReset().mockResolvedValue({ key, anUserId: "an_owner" });
    mocks.context.mockReset();
    mocks.caller.mockReset().mockReturnValue("editor@example.com");
  });

  it("runs a collaborator's call with the owner's Studio key and hands over the caller", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    await expect(withOwnerBuilderAccess("d1", fn)).resolves.toBe("ok");
    expect(mocks.getKey).toHaveBeenCalledWith(owner);
    expect(mocks.context).toHaveBeenCalledWith({
      userEmail: "editor@example.com",
      anStudio: { owner, key, anUserId: "an_owner" },
    });
    expect(fn).toHaveBeenCalledWith("editor@example.com");
  });

  it("refuses someone below the required role before touching the key", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("Requires editor role"));
    const fn = vi.fn();
    await expect(withOwnerBuilderAccess("d1", fn)).rejects.toThrow("editor");
    expect(mocks.getKey).not.toHaveBeenCalled();
    expect(fn).not.toHaveBeenCalled();
  });

  it("runs today's Design for an owner who already has a Builder account", async () => {
    mocks.getKey.mockRejectedValue(
      new AnStudioAccountError("account_exists", "exists"),
    );
    await expect(
      withOwnerBuilderAccess("d1", async (caller, linkPending) => [
        caller,
        linkPending,
      ]),
      // oracle-change: account_exists no longer marks the owner existing in Design
    ).resolves.toEqual(["editor@example.com", false]);
    expect(mocks.context).not.toHaveBeenCalled();
  });

  it("asks only the owner to link Studio", async () => {
    mocks.caller.mockReturnValue("owner@example.com");
    mocks.getKey.mockRejectedValue(
      new AnStudioAccountError("account_exists", "exists"),
    );
    await expect(
      withOwnerBuilderAccess("d1", async (_caller, linkPending) => linkPending),
    ).resolves.toBe(true);
  });

  it("fails loudly when the key can't be set up", async () => {
    mocks.getKey.mockRejectedValue(
      new AnStudioAccountError("setup_failed", "Couldn't set up AN Studio."),
    );
    await expect(
      withOwnerBuilderAccess("d1", async () => "ok"),
    ).rejects.toMatchObject({ statusCode: 503, errorCode: "setup_failed" });
  });

  it("does nothing new when AN Studio is off for the design", async () => {
    mocks.owner.mockResolvedValue(null);
    await expect(
      withOwnerBuilderAccess("d1", async (caller) => caller),
    ).resolves.toBe("editor@example.com");
    expect(mocks.assertAccess).not.toHaveBeenCalled();
  });
});
