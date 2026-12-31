import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createProviderApiRuntime } from "./index.js";

const isBlockedExtensionUrlWithDns = vi.hoisted(() => vi.fn());

vi.mock("../extensions/url-safety.js", () => ({
  createSsrfSafeDispatcher: async () => ({ dispatch: vi.fn() }),
  isBlockedExtensionUrlWithDns,
}));

const runtime = createProviderApiRuntime({
  appId: "test-app",
  providerIds: ["hubspot"],
  getCredentialContext: () => ({
    userEmail: "ada@example.com",
    orgId: "org-1",
  }),
});

beforeEach(() => {
  isBlockedExtensionUrlWithDns.mockReset();
  isBlockedExtensionUrlWithDns.mockResolvedValue(false);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("provider API docs URL validation", () => {
  it("classifies unsupported schemes as client input errors without fetching", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(
      runtime.fetchDocs({
        provider: "hubspot",
        url: "ftp://docs.example.test/openapi.json",
      }),
    ).rejects.toMatchObject({
      name: "ActionContractError",
      statusCode: 400,
      errorCode: "provider_docs_url_unsupported_scheme",
      message: "Docs URL must use https: or http: (got ftp:)",
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(isBlockedExtensionUrlWithDns).not.toHaveBeenCalled();
  });
});
