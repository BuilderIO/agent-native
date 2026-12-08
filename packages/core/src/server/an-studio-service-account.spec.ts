import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ flag: vi.fn() }));

vi.mock("../launchdarkly/evaluate.js", () => ({
  isLaunchDarklyFlagEnabled: mocks.flag,
}));

import {
  registerAnStudioChatHooks,
  isAnStudioChatActive,
  resolveAnStudioChatIdentity,
} from "./an-studio-service-account.js";
import { runWithRequestContext } from "./request-context.js";

describe("AN Studio chat identity", () => {
  const asUser = (authUserId?: string) =>
    runWithRequestContext(
      {
        userEmail: "new@example.com",
        orgId: "org1",
        ...(authUserId ? { authUserId } : {}),
      },
      () => resolveAnStudioChatIdentity(),
    );
  let unregister: () => void;
  beforeEach(() => {
    mocks.flag.mockReset().mockResolvedValue(true);
    unregister = registerAnStudioChatHooks({
      assertWithinLimits: async () => {},
      recordCredits: async () => {},
    });
  });
  afterEach(() => unregister());

  // oracle-change: the shared service account is gone, so its refresh and lookup tests went with it
  it("runs a user's chat as that user", async () => {
    expect(await asUser("an_user_1")).toEqual({
      email: "new@example.com",
      orgId: "org1",
      anUserId: "an_user_1",
    });
  });

  it("is not ready without an AN user id, matching the engine path", async () => {
    expect(await asUser()).toBeNull();
    expect(
      await runWithRequestContext({ userEmail: "new@example.com" }, () =>
        isAnStudioChatActive(),
      ),
    ).toBe(false);
  });

  it("leaves chat on the user's own credentials when the flag is off", async () => {
    mocks.flag.mockResolvedValue(false);
    expect(await asUser("an_user_1")).toBeNull();
  });
});
