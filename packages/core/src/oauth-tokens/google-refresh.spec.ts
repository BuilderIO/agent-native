import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listOAuthAccounts: vi.fn(),
  resolveBundle: vi.fn(),
  saveOAuthTokens: vi.fn(),
  resolveGoogleProviderCredentialCandidates: vi.fn(),
}));

vi.mock("./store.js", () => ({
  listOAuthAccounts: mocks.listOAuthAccounts,
  saveOAuthTokens: mocks.saveOAuthTokens,
}));

vi.mock("../server/google-oauth-credentials.js", () => ({
  resolveGoogleProviderCredentialCandidates:
    mocks.resolveGoogleProviderCredentialCandidates,
}));

vi.mock("../server/interval-job.js", () => ({
  startIntervalJob: vi.fn(),
}));

import { refreshExpiringGoogleTokens } from "./google-refresh.js";
import { resolveStoredGoogleAccountTokens } from "./index.js";

vi.mock("./lifecycle.js", () => ({
  resolveOAuthTokenBundleAccess: mocks.resolveBundle,
}));

describe("refreshExpiringGoogleTokens", () => {
  beforeEach(() => {
    mocks.listOAuthAccounts.mockReset();
    mocks.saveOAuthTokens.mockReset();
    mocks.resolveGoogleProviderCredentialCandidates.mockReset();
    mocks.resolveGoogleProviderCredentialCandidates.mockReturnValue([
      { clientId: "google-client-id", clientSecret: "google-client-secret" },
    ]);
    mocks.listOAuthAccounts.mockImplementation(async (provider: string) => [
      {
        accountId: `${provider}-account`,
        owner: "user@example.com",
        tokens: { refresh_token: `${provider}-refresh`, expiry_date: 0 },
      },
    ]);
    mocks.saveOAuthTokens.mockResolvedValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Response(
            JSON.stringify({
              access_token: "fresh-google-access",
              expires_in: 3600,
              token_type: "Bearer",
            }),
            { status: 200 },
          ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes shared Google and isolated Google Sheets token rows separately", async () => {
    await refreshExpiringGoogleTokens();

    expect(mocks.listOAuthAccounts).toHaveBeenNthCalledWith(1, "google");
    expect(mocks.listOAuthAccounts).toHaveBeenNthCalledWith(2, "google_sheets");
    expect(mocks.saveOAuthTokens).toHaveBeenNthCalledWith(
      1,
      "google",
      "google-account",
      expect.objectContaining({ access_token: "fresh-google-access" }),
    );
    expect(mocks.saveOAuthTokens).toHaveBeenNthCalledWith(
      2,
      "google_sheets",
      "google_sheets-account",
      expect.objectContaining({ access_token: "fresh-google-access" }),
    );
  });
});

it("refreshes the selected owner's expired Google account through the public OAuth API", async () => {
  const fetchGoogle = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      access_token: "fake-new-token",
      expires_in: 3600,
      token_type: "Bearer",
      scope: "updated-scope",
    }),
  );
  vi.stubGlobal("fetch", fetchGoogle);
  mocks.resolveGoogleProviderCredentialCandidates.mockReturnValue([
    { clientId: "fake-client-id", clientSecret: "fake-client-secret" },
  ]);
  const expired = {
    refresh_token: "fake-refresh",
    expiry_date: 0,
    scope: "old-scope",
  };
  mocks.resolveBundle.mockImplementationOnce(async (identity, options) => {
    expect(identity).toEqual({
      provider: "google",
      accountId: "fixture-account",
      resource: "google-broker",
      owner: { scope: "user", id: "owner@example.test" },
    });
    expect(options.storageOwner).toBe("owner@example.test");
    expect(options.shouldRefresh(expired, 0)).toBe(true);
    expect(options.shouldRefresh({ ...expired, expiry_date: 1 }, 0)).toBe(
      false,
    );
    expect(options.shouldRefresh({ expiry_date: 0 }, 0)).toBe(false);
    expect(options.shouldRefresh({ refresh_token: "fake-refresh" }, 0)).toBe(
      false,
    );
    return options.refresh(expired);
  });
  try {
    await expect(
      resolveStoredGoogleAccountTokens("fixture-account", "owner@example.test"),
    ).resolves.toMatchObject({
      access_token: "fake-new-token",
      refresh_token: "fake-refresh",
      token_type: "Bearer",
      scope: "updated-scope",
      expiry_date: expect.any(Number),
    });
    expect(fetchGoogle).toHaveBeenCalledWith(
      "https://oauth2.googleapis.com/token",
      expect.objectContaining({ redirect: "error" }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

it("retains the existing scope when Google omits it and denies a refresh without credentials", async () => {
  const fetchGoogle = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      access_token: "fake-new-token",
      expires_in: 3600,
      token_type: "Bearer",
    }),
  );
  vi.stubGlobal("fetch", fetchGoogle);
  mocks.resolveBundle
    .mockImplementationOnce(async (_identity, options) =>
      options.refresh({ refresh_token: "fake-refresh", scope: "old-scope" }),
    )
    .mockImplementationOnce(async (_identity, options) => options.refresh({}));
  try {
    await expect(
      resolveStoredGoogleAccountTokens("fixture-account", "owner@example.test"),
    ).resolves.toMatchObject({
      scope: "old-scope",
    });
    await expect(
      resolveStoredGoogleAccountTokens("fixture-account", "owner@example.test"),
    ).rejects.toThrow("Google account has no refresh token");
    expect(fetchGoogle).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
