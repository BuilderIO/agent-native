import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  email: vi.fn(),
  orgId: vi.fn(),
  session: vi.fn(),
  settings: new Map<string, Record<string, unknown>>(),
  capture: vi.fn(),
  flag: vi.fn(),
  ownBuilder: vi.fn(),
  userSettings: new Map<string, Record<string, unknown>>(),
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
vi.mock("../feature-flags/store.js", () => ({
  evaluateFeatureFlag: mocks.flag,
}));
vi.mock("../settings/user-settings.js", () => ({
  getUserSetting: async (email: string) =>
    mocks.userSettings.get(email) ?? null,
}));
vi.mock("./builder-api-auth.js", () => ({
  hasBuilderApiCredentialCustody: mocks.ownBuilder,
  hasStoredBuilderApiOAuthGrant: async () => false,
}));
vi.mock("../agent/default-agent-engine.js", () => ({
  readDefaultAgentEngineSettingDetailed: async () => ({
    value: null,
    source: null,
  }),
}));
vi.mock("./credential-provider.js", () => ({
  resolveSecretDetailed: async () => ({ value: null, source: null }),
}));
vi.mock("./builder-oauth.js", () => ({
  getBuilderOAuthSession: mocks.session,
}));
vi.mock("./sentry.js", () => ({ captureRouteError: mocks.capture }));

import {
  refreshAnStudioServiceAccount,
  registerAnStudioChatHooks,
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
    mocks.userSettings.clear();
    mocks.flag.mockReset().mockResolvedValue(true);
    mocks.ownBuilder.mockReset().mockResolvedValue(false);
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
    const asUser = () =>
      runWithRequestContext({ userEmail: "new@example.com" }, () =>
        resolveAnStudioChatIdentity(),
      );
    let unregister: () => void;
    beforeEach(() => {
      unregister = registerAnStudioChatHooks({
        assertWithinLimits: async () => {},
        recordCredits: async () => {},
      });
    });
    afterEach(() => unregister());

    it("puts a net-new user's chat on the service account", async () => {
      mocks.userSettings.set("new@example.com", {
        netNew: true,
        userId: "an_user_1",
      });
      expect(await asUser()).toEqual({
        email: "an-service@example.com",
        orgId: "org1",
        anUserId: "an_user_1",
      });
    });

    it("hands chat back to a user who has since connected their own Builder", async () => {
      mocks.userSettings.set("new@example.com", {
        netNew: true,
        userId: "an_user_1",
      });
      mocks.ownBuilder.mockResolvedValue(true);
      expect(await asUser()).toBeNull();
    });

    it("leaves existing users and a switched-off flag on their own credentials", async () => {
      mocks.userSettings.set("new@example.com", { netNew: false });
      expect(await asUser()).toBeNull();
      mocks.userSettings.set("new@example.com", {
        netNew: true,
        userId: "an_user_1",
      });
      mocks.flag.mockResolvedValue(false);
      expect(await asUser()).toBeNull();
    });
  });
});
