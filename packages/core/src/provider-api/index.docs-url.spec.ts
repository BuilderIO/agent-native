import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createProviderApiDocsAction } from "./actions/provider-api.js";
import { createProviderApiRuntime } from "./index.js";
import { resetProviderQuotaStateForTests } from "./quota-governor.js";

const isBlockedExtensionUrlWithDns = vi.hoisted(() => vi.fn());

vi.mock("../extensions/url-safety.js", () => ({
  createSsrfSafeDispatcher: async () => ({ dispatch: vi.fn() }),
  isBlockedExtensionUrlWithDns,
}));

beforeEach(() => {
  resetProviderQuotaStateForTests();
  vi.stubEnv("AGENT_NATIVE_PROVIDER_API_PERSIST_COOLDOWNS", "0");
  isBlockedExtensionUrlWithDns.mockReset();
  isBlockedExtensionUrlWithDns.mockResolvedValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("rejects a blocked private docs URL as client input before fetching", async () => {
  const url = "http://169.254.169.254.nip.io/latest/meta-data/";
  const fetchMock = vi.spyOn(globalThis, "fetch");
  const runtime = createProviderApiRuntime({
    appId: "content",
    providerIds: ["hubspot"],
    getCredentialContext: () => ({
      userEmail: "ada@example.com",
      orgId: "org-1",
    }),
  });
  const action = createProviderApiDocsAction(runtime);

  await expect(action.run({ provider: "hubspot", url })).rejects.toMatchObject({
    errorCode: "provider_docs_url_blocked",
    statusCode: 400,
    message: expect.stringContaining(url),
  });
  expect(isBlockedExtensionUrlWithDns).toHaveBeenCalledWith(url);
  expect(fetchMock).not.toHaveBeenCalled();
});
