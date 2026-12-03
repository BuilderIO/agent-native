import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  serviceEmail: vi.fn(),
  holdsCredential: vi.fn(),
  holdsGrant: vi.fn(),
  ownedApps: vi.fn(),
  ownedDesigns: vi.fn(),
  userId: vi.fn(),
  settings: new Map<string, Record<string, unknown>>(),
}));

vi.mock("@agent-native/core/server", () => ({
  AN_STUDIO_ACCOUNT_KEY: "an-studio-account",
  readAnStudioAccountRecord: async () => {
    const stored = mocks.settings.get("an-studio-account");
    return stored && typeof stored.netNew === "boolean"
      ? {
          netNew: stored.netNew,
          ...(typeof stored.userId === "string"
            ? { userId: stored.userId }
            : {}),
        }
      : null;
  },
  getAnStudioServiceAccountEmail: mocks.serviceEmail,
  hasBuilderApiCredentialCustody: mocks.holdsCredential,
  hasStoredBuilderApiOAuthGrant: mocks.holdsGrant,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestContext: () => ({ authUserId: mocks.userId() }),
  getRequestUserEmail: () => "person@example.com",
}));
vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: async (_email: string, key: string) =>
    mocks.settings.get(key) ?? null,
  putUserSetting: async (
    _email: string,
    key: string,
    value: Record<string, unknown>,
  ) => {
    mocks.settings.set(key, value);
  },
}));
vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({ where: () => ({ limit: mocks.ownedApps }) }),
        where: () => ({ limit: mocks.ownedDesigns }),
      }),
    }),
  }),
  schema: {
    designs: { id: "id", ownerEmail: "owner_email" },
    designAppRuns: { id: "id", designId: "design_id" },
  },
}));

import {
  recordAnStudioAccount,
  serviceAccountUserId,
} from "./an-studio-account.js";

describe("AN Studio net-new check", () => {
  beforeEach(() => {
    mocks.serviceEmail.mockReset().mockReturnValue("svc@example.com");
    mocks.holdsCredential.mockReset().mockResolvedValue(false);
    mocks.holdsGrant.mockReset().mockResolvedValue(false);
    mocks.ownedApps.mockReset().mockResolvedValue([]);
    mocks.ownedDesigns.mockReset().mockResolvedValue([]);
    mocks.userId.mockReset().mockReturnValue("an_user_1");
    mocks.settings.clear();
  });

  it("sends a net-new person through the service account with their id", async () => {
    await recordAnStudioAccount();
    await expect(serviceAccountUserId("person@example.com")).resolves.toBe(
      "an_user_1",
    );
  });

  it("keeps anyone who holds a Builder credential, or owns a Fusion app, on their own", async () => {
    mocks.holdsGrant.mockResolvedValue(true);
    await recordAnStudioAccount();
    await expect(
      serviceAccountUserId("person@example.com"),
    ).resolves.toBeNull();

    mocks.settings.clear();
    mocks.holdsGrant.mockResolvedValue(false);
    mocks.ownedApps.mockResolvedValue([{ id: "d1" }]);
    await recordAnStudioAccount();
    await expect(
      serviceAccountUserId("person@example.com"),
    ).resolves.toBeNull();

    mocks.settings.clear();
    mocks.ownedApps.mockResolvedValue([]);
    mocks.ownedDesigns.mockResolvedValue([
      {
        data: JSON.stringify({
          fusionApp: { projectId: "p", branchName: "b" },
        }),
      },
    ]);
    await recordAnStudioAccount();
    await expect(
      serviceAccountUserId("person@example.com"),
    ).resolves.toBeNull();
  });

  it("decides once and never re-checks", async () => {
    await recordAnStudioAccount();
    mocks.holdsCredential.mockResolvedValue(true);
    await recordAnStudioAccount();
    await expect(serviceAccountUserId("person@example.com")).resolves.toBe(
      "an_user_1",
    );
  });
});
