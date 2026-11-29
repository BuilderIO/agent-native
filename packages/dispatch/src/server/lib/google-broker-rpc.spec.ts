import { expect, it, vi } from "vitest";

import { handleGoogleBrokerRpc } from "./google-broker-rpc.js";

it("uses the grant's user and rejects injected targets and leaked credentials", async () => {
  const credentials = {
    accessToken: "fake_access",
    refreshToken: "fake_refresh",
  };
  const request = {
    authorization: "fixture-app-authorization",
    handle: "fixture-grant",
    body: {
      jsonrpc: "2.0",
      id: 1,
      method: "google/execute",
      params: { operation: "listMail" },
    },
  };
  const fetchProvider = vi.fn<typeof fetch>(async () =>
    Response.json({
      messages: [{ id: "message-id" }],
      access_token: credentials.accessToken,
      refresh_token: credentials.refreshToken,
    }),
  );
  const dependencies = {
    authenticateApp: vi.fn(async () => ({
      appId: "mail",
      email: "owner@example.test",
      userId: "owner",
    })),
    admit: vi.fn(
      async () =>
        ({
          status: "admitted",
          userId: "owner",
          accountId: "account",
        }) as const,
    ),
    claim: vi.fn(async () => undefined),
    revealHandle: vi.fn(),
    withActiveGrant: async <T>(
      _handle: string,
      _owner: string,
      run: () => Promise<T>,
    ) => run(),
    labEnabled: vi.fn(async () => true),
    resolveGoogleCredential: vi.fn(async () => credentials),
    fetchProvider,
  };
  const injected = await handleGoogleBrokerRpc(
    {
      ...request,
      body: {
        ...request.body,
        params: {
          ...request.body.params,
          user: "other",
          url: "https://example.test",
        },
      },
    },
    dependencies,
  );
  expect(injected.status).toBe(400);
  expect(fetchProvider).not.toHaveBeenCalled();

  const result = await handleGoogleBrokerRpc(request, dependencies);
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(await result.json()).toEqual({
    jsonrpc: "2.0",
    id: 1,
    result: { ids: ["message-id"] },
  });
  expect(dependencies.resolveGoogleCredential).toHaveBeenCalledWith(
    "owner",
    "account",
    "owner@example.test",
    "gmail",
  );
  expect(fetchProvider).toHaveBeenCalledWith(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&fields=messages(id)",
    expect.objectContaining({ method: "GET", redirect: "error" }),
  );

  for (const token of Object.values(credentials)) {
    fetchProvider.mockResolvedValueOnce(
      Response.json({ messages: [{ id: token }] }),
    );
    const leak = await handleGoogleBrokerRpc(request, dependencies);
    expect(leak.status).toBe(502);
    expect(await leak.text()).not.toContain(token);
  }
});
