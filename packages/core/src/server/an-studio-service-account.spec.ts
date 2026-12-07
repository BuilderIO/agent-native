import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  email: vi.fn(),
  orgId: vi.fn(),
  session: vi.fn(),
  settings: new Map<string, Record<string, unknown>>(),
  capture: vi.fn(),
  flag: vi.fn(),
}));

vi.mock("../app-config/index.js", () => ({
  getAppConfig: () => ({
    onboarding: { anStudioBuilderAccount: mocks.email() },
  }),
}));
vi.mock("../org/context.js", () => ({ resolveOrgIdForEmail: mocks.orgId }));
vi.mock("../settings/store.js", () => ({
  getSetting: async (key: string) => mocks.settings.get(key) ?? null,
  putSetting: async (key: string, value: Record<string, unknown>) => {
    mocks.settings.set(key, value);
  },
}));
vi.mock("../launchdarkly/evaluate.js", () => ({
  isLaunchDarklyFlagEnabled: mocks.flag,
}));
vi.mock("./builder-oauth.js", () => ({
  getBuilderOAuthSession: mocks.session,
}));
vi.mock("./sentry.js", () => ({ captureRouteError: mocks.capture }));

import {
  refreshAnStudioServiceAccount,
  registerAnStudioChatHooks,
  isAnStudioChatActive,
  resolveAnStudioChatIdentity,
  runAsAnStudioServiceAccount,
} from "./an-studio-service-account.js";
import { getRequestContext, runWithRequestContext } from "./request-context.js";

describe("AN Studio service account", () => {
  beforeEach(() => {
    mocks.email.mockReset().mockReturnValue("an-service@example.com");
    mocks.orgId.mockReset().mockResolvedValue("org1");
    mocks.session.mockReset().mockResolvedValue({ accessToken: "t" });
    mocks.capture.mockReset();
    mocks.settings.clear();
    mocks.flag.mockReset().mockResolvedValue(true);
  });

  it("runs as the service account's login with only the AN user id attached", async () => {
    const ctx = await runAsAnStudioServiceAccount("an_user_1", async () =>
      getRequestContext(),
    );
    expect(ctx).toMatchObject({
      userEmail: "an-service@example.com",
      orgId: "org1",
      anStudioUserId: "an_user_1",
    });
  });

  it("refuses an id Fusion would reject, and an account that isn't configured", async () => {
    await expect(
      runAsAnStudioServiceAccount("a@b.com", async () => "x"),
    ).rejects.toThrow("not valid");
    mocks.email.mockReturnValue(undefined);
    await expect(
      runAsAnStudioServiceAccount("an_user_1", async () => "x"),
    ).rejects.toThrow("not configured");
  });

  it("refreshes once, then waits until it is due again", async () => {
    await refreshAnStudioServiceAccount(1_000);
    await refreshAnStudioServiceAccount(2_000);
    expect(mocks.session).toHaveBeenCalledTimes(1);
    expect(mocks.session).toHaveBeenCalledWith(
      "an-service@example.com",
      "org1",
      "builder:projects:write",
      { forceRefresh: true },
    );
  });

  it("alerts staff and fails loudly when the grant needs reconnecting", async () => {
    mocks.session.mockResolvedValue(null);
    await expect(refreshAnStudioServiceAccount(1_000)).rejects.toThrow(
      "reconnected",
    );
    expect(mocks.capture).toHaveBeenCalledOnce();
  });

  describe("chat identity", () => {
    const asUser = (authUserId?: string) =>
      runWithRequestContext(
        { userEmail: "new@example.com", ...(authUserId ? { authUserId } : {}) },
        () => resolveAnStudioChatIdentity(),
      );
    let unregister: () => void;
    beforeEach(() => {
      unregister = registerAnStudioChatHooks({
        assertWithinLimits: async () => {},
        recordCredits: async () => {},
      });
    });
    afterEach(() => unregister());

    it("puts any user's chat on the service account with their own id", async () => {
      expect(await asUser("an_user_1")).toEqual({
        email: "an-service@example.com",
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

    it("fails loudly instead of using a personal key when the account isn't configured", async () => {
      mocks.email.mockReturnValue(undefined);
      await expect(asUser("an_user_1")).rejects.toThrow(
        "AN_STUDIO_BUILDER_ACCOUNT",
      );
      mocks.flag.mockResolvedValue(false);
      expect(await asUser("an_user_1")).toBeNull();
    });

    it("leaves chat on the user's own credentials when the flag is off", async () => {
      mocks.flag.mockResolvedValue(false);
      expect(await asUser("an_user_1")).toBeNull();
    });
  });
});
