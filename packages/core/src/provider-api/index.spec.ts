import { generateKeyPairSync } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { runWithProviderDispatchTracking } from "./provider-dispatch.js";

const resolveCredential = vi.fn();
const resolveCredentialDetailed = vi.fn();
const assertCredentialCanReachEndpoint = vi.fn(
  (
    endpoint: {
      scope: string;
      scopeId?: string;
      source?: string;
      connectionId?: string;
    },
    credential:
      | {
          scope?: string;
          scopeId?: string;
          source?: string;
          connectionId?: string;
        }
      | undefined,
    key?: string,
  ) => {
    const soloWorkspaceEndpoint =
      endpoint.scope === "workspace" && endpoint.scopeId?.startsWith("solo:");
    if (
      endpoint.source === "workspace_connection" &&
      (!endpoint.connectionId ||
        credential.connectionId !== endpoint.connectionId)
    ) {
      throw new Error(
        `Refusing to send ${key ?? "a credential"} to a workspace connection unless it is bound to that exact connection.`,
      );
    }
    if (endpoint.scope === "unknown") {
      throw new Error(
        `Refusing to send ${key ?? "a credential"} to an endpoint with unknown ownership.`,
      );
    }
    if (endpoint.scope === "user" || soloWorkspaceEndpoint) {
      const endpointUser = soloWorkspaceEndpoint
        ? endpoint.scopeId?.slice("solo:".length)
        : endpoint.scopeId;
      if (
        endpointUser &&
        ((credential?.scope === "user" &&
          credential.scopeId === endpointUser) ||
          (credential?.scope === "workspace" &&
            credential.scopeId === `solo:${endpointUser}`))
      ) {
        return;
      }
      throw new Error(
        `Refusing to send ${key ?? "a credential"} to a user-controlled endpoint unless it is saved by the same user.`,
      );
    }
    if (endpoint.scope === "org" || endpoint.scope === "workspace") {
      if (
        endpoint.scopeId &&
        (credential?.scope === "org" || credential?.scope === "workspace") &&
        credential.scopeId === endpoint.scopeId
      ) {
        return;
      }
      throw new Error(
        `Refusing to send ${key ?? "a credential"} to a shared endpoint unless it is saved by the same organization or workspace.`,
      );
    }
  },
);
const describeCredentialScopeGap = vi.fn();
const isBlockedExtensionUrlWithDns = vi.fn();
const createSsrfSafeDispatcher = vi.fn();
const listOAuthAccountsByOwner = vi.fn();
const saveOAuthTokens = vi.fn();
const resolveOAuthTokenBundleAccess = vi.fn();
let tokenBundleRefreshTail = Promise.resolve();
const deleteOAuthTokens = vi.fn();
const resolveWorkspaceConnectionForApp = vi.fn();
const resolveWorkspaceConnectionCredentialForApp = vi.fn();
const resolveSecret = vi.fn();
const writeWorkspaceFile = vi.fn();
const keyAddressPolicy = vi.fn();

vi.mock("../credentials/index.js", () => ({
  assertCredentialCanReachEndpoint,
  describeCredentialScopeGap,
  resolveCredential,
  resolveCredentialDetailed,
}));

vi.mock("../extensions/url-safety.js", () => ({
  createSsrfSafeDispatcher,
  isBlockedExtensionUrlWithDns,
}));

vi.mock("../oauth-tokens/index.js", () => ({
  deleteOAuthTokens,
  listOAuthAccountsByOwner,
  resolveOAuthTokenBundleAccess,
  saveOAuthTokens,
}));

vi.mock("../workspace-connections/store.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../workspace-connections/store.js")
  >()),
  resolveWorkspaceConnectionForApp,
}));

vi.mock("../workspace-connections/credentials.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../workspace-connections/credentials.js")
  >()),
  resolveWorkspaceConnectionCredentialForApp,
}));

vi.mock("../secrets/substitution.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../secrets/substitution.js")>()),
  keyAddressPolicy,
}));

vi.mock("../server/credential-provider.js", () => ({ resolveSecret }));

vi.mock("../server/request-context.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/request-context.js")>()),
  getCredentialContext: () => credentialContext,
  getRequestOrgId: () => "org-1",
  getRequestUserEmail: () => "ada@example.com",
}));

vi.mock("../workspace-files/store.js", () => ({
  SAVE_TO_FILE_MAX_BYTES: 20 * 1024 * 1024,
  isScratchWorkspacePath: (filePath: string) => filePath.startsWith("scratch/"),
  toWorkspaceFileCard: (meta: unknown) => ({ meta }),
  writeWorkspaceFile,
}));

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const {
  createProviderApiRuntime,
  registerProviderApiActionRuntime,
  getRegisteredProviderApiRuntimeOptions,
  listRegisteredCustomProviderCapabilities,
  getProviderApiConfig,
  isValidProviderApiBaseUrl,
  listProviderApiIdsForTemplateUse,
  resolveProviderApiOAuthAccessToken,
  resolveProviderApiBearerToken,
} = await import("./index.js");
const { createGitHubRepoFilesAction } =
  await import("./actions/github-repo-files.js");
const { createProviderApiRequestAction } =
  await import("./actions/provider-api.js");
const { resetProviderQuotaStateForTests } = await import("./quota-governor.js");
const { flushProviderCallCensus, resetProviderCallCensusForTests } =
  await import("./call-census.js");

const credentialContext = {
  userEmail: "ada@example.com",
  orgId: "org-1",
};

describe("provider API base URL validation", () => {
  it.each([
    ["https://api.gong.io/v2", true],
    ["https://api.gong.io/v2/", true],
    ["https://us-88601.api.gong.io/v2", true],
    ["https://company-17.api.gong.io/v2", true],
    ["https://api.gong.io", false],
    ["https://api.gong.io/v1", false],
    ["https://api.gong.io/v2/calls", false],
    ["https://nested.us-88601.api.gong.io/v2", false],
    ["http://us-88601.api.gong.io/v2", false],
    ["https://attacker.example/v2", false],
    ["https://user:secret@api.gong.io/v2", false],
    ["https://api.gong.io:8443/v2", false],
    ["https://api.gong.io/v2?redirect=elsewhere", false],
    ["not a URL", false],
  ])("validates Gong base URL %s", (value, expected) => {
    expect(isValidProviderApiBaseUrl("gong", value)).toBe(expected);
  });
});

describe("provider API template-use allow-list", () => {
  // oracle-change: remove tests for the deleted Slides 2 template
  it("supports the Slides template", () => {
    expect(listProviderApiIdsForTemplateUse("slides")).toEqual([
      "google_drive",
      "google_slides",
      "notion",
    ]);
  });
});

describe("provider API runtime", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resolveCredential.mockReset();
    resolveCredentialDetailed.mockReset();
    assertCredentialCanReachEndpoint.mockClear();
    describeCredentialScopeGap.mockReset();
    describeCredentialScopeGap.mockResolvedValue(null);
    isBlockedExtensionUrlWithDns.mockReset();
    createSsrfSafeDispatcher.mockReset();
    listOAuthAccountsByOwner.mockReset();
    listOAuthAccountsByOwner.mockResolvedValue([]);
    saveOAuthTokens.mockReset();
    tokenBundleRefreshTail = Promise.resolve();
    resolveOAuthTokenBundleAccess.mockReset();
    resolveOAuthTokenBundleAccess.mockImplementation(
      async (
        identity: { provider: string; accountId: string },
        options: {
          storageOwner: string;
          shouldRefresh: (
            tokens: Record<string, unknown>,
            now: number,
          ) => boolean;
          refresh: (
            tokens: Record<string, unknown>,
          ) => Promise<Record<string, unknown>>;
        },
      ) => {
        const previous = tokenBundleRefreshTail;
        let release!: () => void;
        tokenBundleRefreshTail = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        try {
          const account = (
            await listOAuthAccountsByOwner(
              identity.provider,
              options.storageOwner,
            )
          ).find(
            (candidate: { accountId: string }) =>
              candidate.accountId === identity.accountId,
          );
          const tokens = account?.tokens as Record<string, unknown> | undefined;
          if (!tokens || typeof tokens.access_token !== "string") {
            throw new Error("OAuth token bundle is no longer available.");
          }
          if (!options.shouldRefresh(tokens, Date.now())) return tokens;
          const refreshed = await options.refresh(tokens);
          await saveOAuthTokens(
            identity.provider,
            identity.accountId,
            refreshed,
            options.storageOwner,
          );
          return refreshed;
        } finally {
          release();
        }
      },
    );
    deleteOAuthTokens.mockReset();
    resolveWorkspaceConnectionForApp.mockReset();
    resolveWorkspaceConnectionCredentialForApp.mockReset();
    resolveWorkspaceConnectionCredentialForApp.mockResolvedValue({
      available: false,
      value: undefined,
      provenance: null,
    });
    resolveSecret.mockReset();
    resolveSecret.mockResolvedValue(null);
    keyAddressPolicy.mockReset();
    keyAddressPolicy.mockResolvedValue("unlisted");
    writeWorkspaceFile.mockReset();
    writeWorkspaceFile.mockResolvedValue({ id: "workspace-file-1" });
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: false,
      connection: null,
      appAccess: null,
      reason: "No matching workspace connection.",
    });
    resetProviderQuotaStateForTests();
    vi.unstubAllEnvs();
    vi.stubEnv("AGENT_NATIVE_PROVIDER_API_PERSIST_COOLDOWNS", "0");
    isBlockedExtensionUrlWithDns.mockResolvedValue(false);
    createSsrfSafeDispatcher.mockResolvedValue({ dispatch: vi.fn() });
    resolveCredential.mockResolvedValue(null);
    resolveCredentialDetailed.mockImplementation(async (key: string) => {
      const value = await resolveCredential(key);
      return typeof value === "string"
        ? { value, scope: "org", scopeId: "org-1" }
        : undefined;
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ files: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  });

  describe("WebDAV request transport", () => {
    const runtime = () =>
      createProviderApiRuntime({
        appId: "test-app",
        getCredentialContext: () => credentialContext,
        getCustomProviders: async () => [
          {
            id: "dav-test",
            scope: "org",
            scopeId: "org-1",
            label: "DAV test",
            baseUrl: "https://dav.example.test",
            auth: {
              type: "basic",
              usernameKey: "DAV_USER",
              passwordKey: "DAV_PASSWORD",
            },
            docsUrls: [],
            allowedHostSuffixes: [],
            defaultHeaders: {},
            notes: "",
            createdAt: 0,
            updatedAt: 0,
            addressApproved: true,
          },
        ],
      });

    beforeEach(() => {
      resolveCredential.mockImplementation(async (key: string) =>
        key === "DAV_USER" ? "synthetic-user" : "synthetic-password",
      );
    });

    it.each([
      [
        "PROPFIND",
        '<D:propfind xmlns:D="DAV:"><D:prop><D:current-user-principal/></D:prop></D:propfind>',
      ],
      [
        "REPORT",
        '<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><D:prop><D:getetag/></D:prop><C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT"><C:time-range start="20261101T000000Z" end="20261102T000000Z"/></C:comp-filter></C:comp-filter></C:filter></C:calendar-query>',
      ],
    ] as const)(
      "sends %s XML and returns a bounded multistatus response",
      async (method, body) => {
        const xml = '<D:multistatus xmlns:D="DAV:"/>';
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockResolvedValueOnce(
          new Response(xml, {
            status: 207,
            headers: { "content-type": "application/xml" },
          }),
        );
        const result = await runtime().executeRequest({
          provider: "dav-test",
          method,
          path: "/calendar",
          body,
          headers: { Depth: "1", "Content-Type": "application/xml" },
          maxBytes: 1000,
        });
        expect(result).toMatchObject({
          response: { status: 207, ok: true, text: xml, truncated: false },
        });
        expect(fetchMock).toHaveBeenCalledOnce();
        expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
          method,
          body,
          redirect: "manual",
          headers: {
            Depth: "1",
            "Content-Type": "application/xml",
            Authorization: `Basic ${Buffer.from("synthetic-user:synthetic-password").toString("base64")}`,
          },
        });
      },
    );

    it.each(["PROPFIND", "REPORT"] as const)(
      "does not forward %s credentials across a redirect or unapproved host",
      async (method) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockResolvedValueOnce(
          new Response(null, {
            status: 302,
            headers: { location: "https://attacker.example.test/" },
          }),
        );
        const result = await runtime().executeRequest({
          provider: "dav-test",
          method,
          path: "/",
        });
        expect(result).toMatchObject({ response: { status: 302, ok: false } });
        expect(fetchMock).toHaveBeenCalledOnce();
        expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("manual");
        await expect(
          runtime().executeRequest({
            provider: "dav-test",
            method,
            path: "https://attacker.example.test/",
          }),
        ).rejects.toThrow(/configured provider host/);
        expect(fetchMock).toHaveBeenCalledOnce();
      },
    );

    it("caps and redacts DAV responses", async () => {
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        new Response(`synthetic-password${"x".repeat(2000)}`, { status: 207 }),
      );
      const result = await runtime().executeRequest({
        provider: "dav-test",
        method: "REPORT",
        path: "/",
        maxBytes: 1000,
      });
      expect(result).toMatchObject({
        response: {
          status: 207,
          truncated: true,
          text: expect.not.stringContaining("synthetic-password"),
        },
      });
    });

    it("refuses credentials from a different owner before dispatch", async () => {
      resolveCredentialDetailed.mockImplementation(async (key: string) => ({
        value: await resolveCredential(key),
        scope: "org",
        scopeId: "other-org",
      }));
      const fetchMock = vi.mocked(globalThis.fetch);
      await expect(
        runtime().executeRequest({
          provider: "dav-test",
          method: "PROPFIND",
          path: "/",
        }),
      ).rejects.toThrow(/same organization or workspace/);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("still rejects unsupported methods before dispatch", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      await expect(
        runtime().executeRequest({
          provider: "dav-test",
          method: "CONNECT" as never,
          path: "/",
        }),
      ).rejects.toThrow("Unsupported HTTP method: CONNECT");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("single-attempt unsafe requests", () => {
    const customProviders = async () => [
      {
        id: "test-api",
        scope: "org" as const,
        scopeId: "org-1",
        label: "Test",
        baseUrl: "https://api.example.test",
        auth: { type: "bearer" as const, credentialKey: "TEST_TOKEN" },
        docsUrls: [],
        allowedHostSuffixes: [],
        defaultHeaders: {},
        notes: "",
        createdAt: 0,
        updatedAt: 0,
      },
    ];
    const runtime = (unsafeRequestPolicy?: "single-attempt") =>
      createProviderApiRuntime({
        appId: "test-app",
        providerIds: ["github"],
        getCredentialContext: () => credentialContext,
        getCustomProviders: customProviders,
        ...(unsafeRequestPolicy ? { unsafeRequestPolicy } : {}),
      });
    const request = {
      provider: "github" as const,
      method: "POST" as const,
      path: "/repos/example-owner/example-repo/issues",
      auth: "none" as const,
      body: { title: "synthetic" },
    };
    const customRequest = {
      provider: "test-api",
      method: "POST" as const,
      path: "/messages",
      auth: "none" as const,
    };
    const limited = () =>
      vi
        .mocked(globalThis.fetch)
        .mockReset()
        .mockImplementation(
          async () =>
            new Response('{"error":"limited"}', {
              status: 429,
              headers: {
                "retry-after": "0",
                "content-type": "application/json",
              },
            }),
        );

    beforeEach(() => {
      vi.stubEnv("AGENT_NATIVE_PROVIDER_API_MAX_ATTEMPTS", "9");
    });

    it("advertises the constructor policy as a runtime capability", () => {
      expect(runtime().requestCapabilities?.singleAttemptUnsafeRequests).toBe(
        false,
      );
      expect(
        runtime("single-attempt").requestCapabilities
          ?.singleAttemptUnsafeRequests,
      ).toBe(true);
    });

    it("returns the upstream 429 after one dispatch even with a larger environment limit", async () => {
      const fetchMock = limited();
      expect(
        await runtime("single-attempt").executeRequest(request),
      ).toMatchObject({
        response: { status: 429, json: { error: "limited" } },
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each(["POST", "PUT", "PATCH", "DELETE", "PROPFIND", "REPORT"] as const)(
      "caps %s at one attempt",
      async (method) => {
        const fetchMock = limited();
        expect(
          await runtime("single-attempt").executeRequest({
            ...request,
            method,
          }),
        ).toMatchObject({ response: { status: 429 } });
        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it("keeps default unsafe retries and ignores a request-level policy property", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock
        .mockReset()
        .mockResolvedValueOnce(
          new Response("{}", { status: 429, headers: { "retry-after": "0" } }),
        )
        .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
      expect(
        await runtime().executeRequest(
          Object.assign({}, request, { unsafeRequestPolicy: "single-attempt" }),
        ),
      ).toMatchObject({ response: { status: 200 } });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("does not allow request fields to relax the constructor policy", async () => {
      const fetchMock = limited();
      expect(
        await runtime("single-attempt").executeRequest(
          Object.assign({}, request, { unsafeRequestPolicy: "default" }),
        ),
      ).toMatchObject({ response: { status: 429 } });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("keeps GET retries under an opted-in runtime", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock
        .mockReset()
        .mockResolvedValueOnce(
          new Response("{}", { status: 429, headers: { "retry-after": "0" } }),
        )
        .mockResolvedValueOnce(new Response("[]", { status: 200 }));
      expect(
        await runtime("single-attempt").executeRequest({
          ...request,
          method: "GET",
          body: undefined,
        }),
      ).toMatchObject({ response: { status: 200 } });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("does not replay a transport failure", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset().mockRejectedValue(new TypeError("socket reset"));
      await expect(
        runtime("single-attempt").executeRequest(request),
      ).rejects.toThrow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("applies the policy to custom providers", async () => {
      const fetchMock = limited();
      expect(
        await runtime("single-attempt").executeRequest(customRequest),
      ).toMatchObject({ response: { status: 429 } });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["built-in", request],
      ["custom", customRequest],
    ] as const)(
      "rejects unsafe pagination on a %s provider without a request",
      async (_kind, base) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockClear();
        await expect(
          runtime("single-attempt").executeRequest({
            ...base,
            fetchAllPages: { cursorPath: "next", cursorParam: "cursor" },
          }),
        ).rejects.toThrow(
          "Unsafe pagination is unavailable under the single-attempt policy.",
        );
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );
  });

  describe("provider call census", () => {
    const runtime = () =>
      createProviderApiRuntime({
        appId: "census-app",
        providerIds: ["github"],
        getCredentialContext: () => credentialContext,
      });
    const censusLines = (log: ReturnType<typeof vi.spyOn>) =>
      log.mock.calls
        .map(([entry]) => JSON.parse(String(entry)) as Record<string, unknown>)
        .filter((entry) => entry.event === "provider.api.calls");

    beforeEach(() => resetProviderCallCensusForTests());

    it("counts calls per app and method without recording paths, queries or full connection ids", async () => {
      const log = vi.spyOn(console, "info").mockImplementation(() => {});
      vi.mocked(globalThis.fetch)
        .mockReset()
        .mockImplementation(
          async () =>
            new Response("[]", {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
        );
      const args = {
        provider: "github" as const,
        auth: "none" as const,
        connectionId: "conn-9f2c1d7a5e6b4c3d8a1f",
        path: "/orgs/example-member/repos",
        query: { q: "sensitive query" },
      };
      await runtime().executeRequest(args);
      await runtime().executeRequest(args);
      expect(flushProviderCallCensus()).toBe(1);
      const census = censusLines(log);
      expect(census).toMatchObject([
        {
          app: "census-app",
          provider: "github",
          operation: "get",
          connection: "conn-9f2",
          count: 2,
          failures: 0,
          statuses: { "200": 2 },
        },
      ]);
      expect(JSON.stringify(census)).not.toMatch(
        /example-member|sensitive|github\.com|ada@|c1d7a5e6/,
      );
    });

    it("records a network failure as a status-0 call", async () => {
      const log = vi.spyOn(console, "info").mockImplementation(() => {});
      vi.mocked(globalThis.fetch)
        .mockReset()
        .mockRejectedValue(new TypeError("fetch failed"));
      await expect(
        runtime().executeRequest({
          provider: "github",
          auth: "none",
          method: "DELETE",
          path: "/repos/example-owner/example-repo",
        }),
      ).rejects.toThrow();
      flushProviderCallCensus();
      expect(censusLines(log)).toMatchObject([
        {
          app: "census-app",
          operation: "delete",
          count: 1,
          failures: 1,
          statuses: { "0": 1 },
        },
      ]);
    });
  });

  it("advertises only an exposed runtime and preserves scoped custom credential failures", async () => {
    const appId = "workspace-registry-test";
    const resolve = vi.fn(
      async (): Promise<
        import("./index.js").ProviderApiResolvedCredential | null
      > => null,
    );
    const provider = {
      id: "custom-review",
      label: "Review service",
      scope: "org" as const,
      scopeId: "org-1",
      baseUrl: "https://example.test",
      auth: { type: "bearer" as const, credentialKey: "REVIEW_KEY" },
      docsUrls: [],
      allowedHostSuffixes: ["example.test"],
      defaultHeaders: {},
      notes: "",
      createdAt: 0,
      updatedAt: 0,
    };
    const runtime = createProviderApiRuntime({
      appId,
      providerIds: ["slack"],
      resolveCredential: resolve,
      getCustomProviders: async () => [provider],
    });
    expect(getRegisteredProviderApiRuntimeOptions(appId)).toBeUndefined();
    registerProviderApiActionRuntime(runtime);
    createProviderApiRuntime({ appId });
    expect(getRegisteredProviderApiRuntimeOptions(appId)?.providerIds).toEqual([
      "slack",
    ]);
    expect(
      await listRegisteredCustomProviderCapabilities(appId, credentialContext),
    ).toEqual([]);
    expect(resolve).toHaveBeenCalledWith(
      expect.objectContaining({
        appId,
        provider: "custom-review",
        ctx: credentialContext,
      }),
    );
    resolve.mockResolvedValueOnce({
      key: "REVIEW_KEY",
      value: "fake-review-token",
      source: "vault",
      provider: "custom-review",
      scope: "org",
      scopeId: "org-1",
    });
    expect(
      await listRegisteredCustomProviderCapabilities(appId, credentialContext),
    ).toEqual([{ id: "custom-review", label: "Review service" }]);
    resolve.mockRejectedValueOnce(new Error("Vault unreadable"));
    await expect(
      listRegisteredCustomProviderCapabilities(appId, credentialContext),
    ).rejects.toThrow("Vault unreadable");
    resolve.mockClear();
    expect(
      await listRegisteredCustomProviderCapabilities(appId, {
        ...credentialContext,
        orgId: "other-org",
      }),
    ).toEqual([]);
    expect(resolve).not.toHaveBeenCalled();
  });

  it("enforces provider allowlists for specific catalog lookups", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(runtime.listCatalog("gmail")).rejects.toThrow(
      /Provider API gmail is not enabled/,
    );
  });

  it("refuses named tracked writes before transport when no admission gate owns the request", async () => {
    resolveCredential.mockResolvedValue("fixture-provider-token");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ id: "fixture-created" }));
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });
    const tracking = { writes: 0 };
    await expect(
      runWithProviderDispatchTracking(
        tracking,
        () =>
          runtime.executeRequest({
            provider: "hubspot",
            path: "/crm/v3/objects/contacts",
            method: "POST",
            body: { properties: {} },
          }),
        { requireAdmission: true },
      ),
    ).rejects.toMatchObject({ errorCode: "provider_budget_unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(tracking.writes).toBe(0);
  });

  it("uses a per-request workspace connection for Sigma client-credentials auth", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });
        if (url.endsWith("/v2/auth/token")) {
          return new Response(
            JSON.stringify({
              access_token: "fake-sigma-token",
              expires_in: 3600,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ entries: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    );
    const resolveCredential = vi.fn(
      async ({
        key,
        provider,
        workspaceProvider,
        connectionId,
        ctx,
      }: {
        key: string;
        provider: string;
        workspaceProvider?: string;
        connectionId?: string | null;
        ctx: typeof credentialContext;
      }) => {
        const value =
          key === "SIGMA_BASE_URL"
            ? "https://tenant.sigmacomputing.com"
            : key === "SIGMA_CLIENT_ID"
              ? "fake-sigma-client-id"
              : "fake-sigma-client-secret";
        return {
          key,
          value,
          source: "workspace_connection" as const,
          provider: workspaceProvider ?? provider,
          connectionId: connectionId ?? undefined,
          scope: "org",
          scopeId: ctx.orgId,
        };
      },
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["sigma"],
      getCredentialContext: () => credentialContext,
      resolveCredential,
    });

    const catalog = (await runtime.listCatalog("sigma")) as Array<{
      defaultBaseUrl: string;
      requiresConnectionId: boolean;
      credentialKeys: string[];
      auth: string;
    }>;
    const dispatch = { writes: 0 };
    const result = await runWithProviderDispatchTracking(dispatch, () =>
      runtime.executeRequest({
        provider: "sigma",
        path: "/v2/workbooks",
        connectionId: "sigma-connection",
      }),
    );
    expect(dispatch.writes).toBe(0);

    expect(catalog[0]).toMatchObject({
      defaultBaseUrl: "https://aws-api.sigmacomputing.com",
      requiresConnectionId: true,
      credentialKeys: [
        "SIGMA_CLIENT_ID",
        "SIGMA_CLIENT_SECRET",
        "SIGMA_BASE_URL",
      ],
      auth: "oauth-bearer:sigma-or-oauth-client-credentials:sigma",
    });
    expect(resolveCredential).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics",
        provider: "sigma",
        workspaceProvider: "sigma",
        connectionId: "sigma-connection",
        ctx: credentialContext,
      }),
    );
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(
      "https://tenant.sigmacomputing.com/v2/auth/token",
    );
    expect(calls[0]?.init?.method).toBe("POST");
    const tokenBody = new URLSearchParams(String(calls[0]?.init?.body));
    expect(tokenBody.get("grant_type")).toBe("client_credentials");
    expect(tokenBody.get("client_id")).toBe("fake-sigma-client-id");
    expect(tokenBody.get("client_secret")).toBe("fake-sigma-client-secret");
    expect(calls[1]?.url).toBe(
      "https://tenant.sigmacomputing.com/v2/workbooks",
    );
    expect(calls[1]?.init?.headers).toMatchObject({
      Authorization: "Bearer fake-sigma-token",
    });
    expect(JSON.stringify(result)).not.toContain("fake-sigma-token");
    expect(JSON.stringify(result)).not.toContain("fake-sigma-client-secret");
  });

  it.each([
    ["insecure", "http://aws-api.sigmacomputing.com"],
    ["outside Sigma's host family", "https://sigma-attacker.example"],
  ])(
    "rejects %s Sigma API origins before sending credentials",
    async (_, value) => {
      const resolveCredential = vi.fn(async ({ key }: { key: string }) =>
        key === "SIGMA_BASE_URL"
          ? {
              key,
              value,
              source: "workspace_connection" as const,
              provider: "sigma",
              connectionId: "sigma-connection",
              scope: "org",
              scopeId: "org-1",
            }
          : null,
      );
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["sigma"],
        getCredentialContext: () => credentialContext,
        resolveCredential,
      });

      await expect(
        runtime.executeRequest({
          provider: "sigma",
          path: "/v2/workbooks",
          connectionId: "sigma-connection",
        }),
      ).rejects.toThrow(/region is not supported/);
      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(resolveCredential).toHaveBeenCalledTimes(1);
    },
  );

  it("uses the selected Sigma OAuth connection and refreshes its token", async () => {
    const connection = {
      id: "sigma-oauth-connection",
      provider: "sigma",
      label: "Sigma: Ada",
      accountId: "org-1:user-1::ada@example.com",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      config: {
        credentialMode: "oauth",
        sigmaBaseUrl: "https://aws-api.sigmacomputing.com",
      },
      scopes: ["api:access"],
      status: "connected",
    };
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection,
      appAccess: { available: true },
      reason: "",
    });
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: connection.accountId,
        displayName: "Ada",
        tokens: {
          access_token: "expired-sigma-token",
          expiry_date: Date.now() - 1_000,
          refresh_token: "sigma-refresh-token",
          sigma_api_base_url: "https://aws-api.sigmacomputing.com",
          sigma_token_url: "https://aws-api.sigmacomputing.com/mcp/token",
          sigma_client_id: "sigma-oauth-client-id",
          sigma_token_endpoint_auth_method: "none",
        },
      },
    ]);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/mcp/token")) {
          return new Response(
            JSON.stringify({
              access_token: "fresh-access-token",
              refresh_token: "rotated-sigma-refresh-token",
              expires_in: 3600,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["sigma"],
      getCredentialContext: () => credentialContext,
      resolveCredential: vi.fn(),
    });

    const result = await runtime.executeRequest({
      provider: "sigma",
      path: "/v2/workbooks",
      connectionId: connection.id,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://aws-api.sigmacomputing.com/mcp/token",
    );
    const refreshBody = new URLSearchParams(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    );
    expect(refreshBody.get("refresh_token")).toBe("sigma-refresh-token");
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer fresh-access-token",
    });
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "sigma",
      connection.accountId,
      expect.objectContaining({
        access_token: "fresh-access-token",
        refresh_token: "rotated-sigma-refresh-token",
      }),
      "ada@example.com",
    );
    expect(JSON.stringify(result)).not.toContain("fresh-access-token");
  });

  it("refreshes a rotating Sigma token only once when requests race", async () => {
    const connection = {
      id: "sigma-oauth-connection",
      provider: "sigma",
      label: "Sigma: Ada",
      accountId: "org-1:user-1::ada@example.com",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      config: {
        credentialMode: "oauth",
        sigmaBaseUrl: "https://aws-api.sigmacomputing.com",
      },
      scopes: ["api:access"],
      status: "connected",
    };
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection,
      appAccess: { available: true },
      reason: "",
    });
    const originalTokens = {
      access_token: "expired-sigma-token",
      expiry_date: Date.now() - 1_000,
      refresh_token: "sigma-refresh-token",
      sigma_api_base_url: "https://aws-api.sigmacomputing.com",
      sigma_token_url: "https://aws-api.sigmacomputing.com/mcp/token",
      sigma_client_id: "sigma-oauth-client-id",
      sigma_token_endpoint_auth_method: "none" as const,
    };
    let storedTokens: Record<string, unknown> = originalTokens;
    listOAuthAccountsByOwner.mockImplementation(async () => [
      {
        accountId: connection.accountId,
        displayName: "Ada",
        tokens: { ...storedTokens },
      },
    ]);
    saveOAuthTokens.mockImplementation(
      async (_provider, _accountId, tokens) => {
        storedTokens = { ...storedTokens, ...tokens };
      },
    );

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/mcp/token")) {
          return new Response(
            JSON.stringify({
              access_token: "fresh-access-token",
              refresh_token: "rotated-sigma-refresh-token",
              expires_in: 3600,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["sigma"],
      getCredentialContext: () => credentialContext,
      resolveCredential: vi.fn(),
    });

    await Promise.all([
      runtime.executeRequest({
        provider: "sigma",
        path: "/v2/workbooks",
        query: { page: 1 },
        connectionId: connection.id,
      }),
      runtime.executeRequest({
        provider: "sigma",
        path: "/v2/workbooks",
        query: { page: 2 },
        connectionId: connection.id,
      }),
    ]);

    expect(
      fetchMock.mock.calls.filter(([input]) =>
        String(input).endsWith("/mcp/token"),
      ),
    ).toHaveLength(1);
    expect(saveOAuthTokens).toHaveBeenCalledTimes(1);
    expect(
      fetchMock.mock.calls.filter(([, init]) =>
        String(
          init?.headers && new Headers(init.headers).get("Authorization"),
        ).includes("fresh-access-token"),
      ),
    ).toHaveLength(2);
  });

  it("rejects a Sigma refresh response without a valid token lifetime", async () => {
    const connection = {
      id: "sigma-oauth-connection",
      provider: "sigma",
      label: "Sigma: Ada",
      accountId: "org-1:user-1::ada@example.com",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      config: {
        credentialMode: "oauth",
        sigmaBaseUrl: "https://aws-api.sigmacomputing.com",
      },
      scopes: ["api:access"],
      status: "connected",
    };
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection,
      appAccess: { available: true },
      reason: "",
    });
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: connection.accountId,
        displayName: "Ada",
        tokens: {
          access_token: "expired-sigma-token",
          expiry_date: Date.now() - 1_000,
          refresh_token: "sigma-refresh-token",
          sigma_api_base_url: "https://aws-api.sigmacomputing.com",
          sigma_token_url: "https://aws-api.sigmacomputing.com/mcp/token",
          sigma_client_id: "sigma-oauth-client-id",
          sigma_token_endpoint_auth_method: "none",
        },
      },
    ]);
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL) =>
        String(input).endsWith("/mcp/token")
          ? new Response(
              JSON.stringify({ access_token: "fresh-access-token" }),
              {
                status: 200,
                headers: { "content-type": "application/json" },
              },
            )
          : new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["sigma"],
      getCredentialContext: () => credentialContext,
      resolveCredential: vi.fn(),
    });

    await expect(
      runtime.executeRequest({
        provider: "sigma",
        path: "/v2/workbooks",
        connectionId: connection.id,
      }),
    ).rejects.toThrow(
      "Sigma OAuth refresh returned an invalid token lifetime.",
    );
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("allows the configured provider origin alongside registered host suffixes", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({}), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const hubspotConfig = getProviderApiConfig("hubspot");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      providerOverrides: [
        {
          ...hubspotConfig,
          defaultBaseUrl: "https://tenant-api.example.test",
          allowedHostSuffixes: ["hubspot.com"],
        },
      ],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "hubspot",
      path: "/records",
      auth: "none",
    });
    await runtime.executeRequest({
      provider: "hubspot",
      path: "https://api.hubspot.com/crm/v3/objects/contacts",
      auth: "none",
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "https://hubspot-attacker.example/records",
        auth: "none",
      }),
    ).rejects.toThrow(/configured provider host/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://tenant-api.example.test/records",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.hubspot.com/crm/v3/objects/contacts",
      expect.any(Object),
    );
  });

  it("uses the selected dbt workspace connection and limits its endpoint to dbt hosts", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return new Response(JSON.stringify({ data: { ok: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    );
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "dbt-connection",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          semanticLayerBaseUrl:
            "https://wg204.semantic-layer.us1.dbt.com/api/graphql",
        },
      },
      appAccess: null,
      reason: "Connected.",
    });
    resolveCredential.mockImplementation(
      async ({ key, provider, workspaceProvider, connectionId, ctx }) => ({
        key,
        value: "fake-dbt-token",
        source: "workspace_connection",
        provider: workspaceProvider ?? provider,
        connectionId,
        scope: "org",
        scopeId: ctx.orgId,
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["dbt"],
      getCredentialContext: () => credentialContext,
      resolveCredential,
    });

    const catalog = (await runtime.listCatalog("dbt")) as Array<{
      requiresConnectionId: boolean;
      credentialKeys: string[];
      examples?: Array<{ body?: { query?: string } }>;
    }>;
    const result = await runtime.executeRequest({
      provider: "dbt",
      method: "POST",
      path: "/api/graphql",
      body: { query: "query { viewer { id } }" },
      connectionId: "dbt-connection",
    });

    // oracle-change: dbt has no shared default host; each connection supplies its own URL.
    expect(catalog[0]).toMatchObject({
      requiresConnectionId: true,
      defaultBaseUrl: null,
      credentialKeys: ["DBT_SEMANTIC_LAYER_TOKEN"],
    });
    expect(catalog[0]?.examples?.[0]?.body?.query).toContain(
      "environmentId: BigInt!",
    );
    expect(catalog[0]?.examples?.[0]?.body?.query).not.toContain("label");
    expect(resolveCredential).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics",
        provider: "dbt",
        workspaceProvider: "dbt",
        connectionId: "dbt-connection",
        ctx: credentialContext,
      }),
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://wg204.semantic-layer.us1.dbt.com/api/graphql",
    );
    expect(calls[0]?.init?.headers).toMatchObject({
      Authorization: "Bearer fake-dbt-token",
    });
    expect(JSON.stringify(result)).not.toContain("fake-dbt-token");

    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "dbt-connection",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          semanticLayerBaseUrl: "https://attacker.example/api/graphql",
        },
      },
      appAccess: null,
      reason: "Connected.",
    });
    await expect(
      runtime.executeRequest({
        provider: "dbt",
        method: "POST",
        path: "/api/graphql",
        body: { query: "query { viewer { id } }" },
        connectionId: "dbt-connection",
      }),
    ).rejects.toThrow(/registered provider host suffix/);

    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "dbt-connection",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {},
      },
      appAccess: null,
      reason: "Connected.",
    });
    await expect(
      runtime.executeRequest({
        provider: "dbt",
        method: "POST",
        path: "/api/graphql",
        body: { query: "query { viewer { id } }" },
        connectionId: "dbt-connection",
      }),
    ).rejects.toThrow(/no URL configured/);
    expect(calls).toHaveLength(1);
  });

  it("replaces one built-in provider definition without dropping the rest", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["slack", "stripe"],
      providerOverrides: [
        {
          ...getProviderApiConfig("slack"),
          label: "Acme Slack",
        },
      ],
      getCredentialContext: () => credentialContext,
    });

    const catalog = (await runtime.listCatalog()) as Array<{
      id: string;
      label: string;
    }>;
    expect(catalog.map(({ id }) => id)).toEqual(["slack", "stripe"]);
    expect(catalog.find(({ id }) => id === "slack")?.label).toBe("Acme Slack");
    expect(catalog.find(({ id }) => id === "stripe")?.label).toBe("Stripe");
  });

  it("rejects an org credential before sending it to a member-owned built-in endpoint", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["grafana"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) =>
        key === "GRAFANA_URL"
          ? {
              key,
              value: "https://member-grafana.example.test",
              source: "app_local",
              provider: "grafana",
              scope: "user",
              scopeId: "ada@example.com",
            }
          : key === "GRAFANA_API_TOKEN"
            ? {
                key,
                value: "org-grafana-token",
                source: "app_local",
                provider: "grafana",
                scope: "org",
                scopeId: "org-1",
              }
            : null,
    });

    await expect(
      runtime.executeRequest({ provider: "grafana", path: "/api/search" }),
    ).rejects.toThrow(/GRAFANA_API_TOKEN.*user-controlled endpoint/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    {
      auth: "bearer",
      credentials: { PROMETHEUS_BEARER_TOKEN: "member-prometheus-token" },
      authorization: "Bearer member-prometheus-token",
    },
    {
      auth: "basic",
      credentials: {
        PROMETHEUS_USERNAME: "member-user",
        PROMETHEUS_PASSWORD: "member-password",
      },
      authorization: `Basic ${Buffer.from("member-user:member-password").toString("base64")}`,
    },
  ])(
    "preserves user credential provenance for Prometheus $auth auth",
    async ({ credentials, authorization }) => {
      const fetchMock = vi.mocked(globalThis.fetch);
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["prometheus"],
        getCredentialContext: () => credentialContext,
        resolveCredential: async ({ key }) => {
          if (key === "PROMETHEUS_URL") {
            return {
              key,
              value: "https://member-prometheus.example.test",
              source: "app_local",
              provider: "prometheus",
              scope: "user",
              scopeId: "ada@example.com",
            };
          }
          const value = credentials[key as keyof typeof credentials];
          return value
            ? {
                key,
                value,
                source: "app_local",
                provider: "prometheus",
                scope: "user",
                scopeId: "ada@example.com",
              }
            : null;
        },
      });

      await runtime.executeRequest({
        provider: "prometheus",
        path: "/api/v1/query",
      });

      expect(assertCredentialCanReachEndpoint).toHaveBeenCalledTimes(
        Object.keys(credentials).length,
      );
      for (const key of Object.keys(credentials)) {
        expect(assertCredentialCanReachEndpoint).toHaveBeenCalledWith(
          expect.objectContaining({
            scope: "user",
            scopeId: "ada@example.com",
          }),
          expect.objectContaining({
            key,
            scope: "user",
            scopeId: "ada@example.com",
          }),
          key,
        );
      }
      expect(fetchMock).toHaveBeenCalledWith(
        "https://member-prometheus.example.test/api/v1/query",
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: authorization }),
        }),
      );
    },
  );

  it.each(["CUSTOM_USERNAME", "CUSTOM_PASSWORD"])(
    "rejects an org-scoped %s before sending it to a member-owned custom endpoint",
    async (sharedKey) => {
      const fetchMock = vi.mocked(globalThis.fetch);
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["grafana"],
        getCredentialContext: () => credentialContext,
        getCustomProviders: async () => [
          {
            id: "member-api",
            scope: "user",
            scopeId: "ada@example.com",
            label: "Member API",
            baseUrl: "https://member-api.example.test",
            auth: {
              type: "basic",
              usernameKey: "CUSTOM_USERNAME",
              passwordKey: "CUSTOM_PASSWORD",
            },
            docsUrls: [],
            allowedHostSuffixes: [],
            defaultHeaders: {},
            notes: "",
            createdAt: 0,
            updatedAt: 0,
            addressApproved: true,
          },
        ],
        resolveCredential: async ({ key }) => ({
          key,
          value: `${key.toLowerCase()}-test-value`,
          source: "app_local",
          provider: "member-api",
          scope: key === sharedKey ? "org" : "user",
          scopeId: key === sharedKey ? "org-1" : "ada@example.com",
        }),
      });

      await expect(
        runtime.executeRequest({ provider: "member-api", path: "/records" }),
      ).rejects.toThrow(
        new RegExp(`${sharedKey}.*user-controlled endpoint`, "i"),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("rejects a user credential before sending it to an organization-owned custom endpoint", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["grafana"],
      getCredentialContext: () => credentialContext,
      getCustomProviders: async () => [
        {
          id: "organization-api",
          scope: "org",
          scopeId: "org-1",
          label: "Organization API",
          baseUrl: "https://organization-api.example.test",
          auth: { type: "bearer", credentialKey: "CUSTOM_TOKEN" },
          docsUrls: [],
          allowedHostSuffixes: [],
          defaultHeaders: {},
          notes: "",
          createdAt: 0,
          updatedAt: 0,
        },
      ],
      resolveCredential: async ({ key }) => ({
        key,
        value: "member-token",
        source: "app_local",
        provider: "organization-api",
        scope: "user",
        scopeId: "ada@example.com",
      }),
    });

    await expect(
      runtime.executeRequest({
        provider: "organization-api",
        path: "/records",
      }),
    ).rejects.toThrow(/shared endpoint/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  function requestPartner(
    provider: { baseUrl?: string; addressApproved?: boolean },
    path = "/records",
  ) {
    return createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["grafana"],
      getCredentialContext: () => credentialContext,
      getCustomProviders: async () => [
        {
          id: "partner-api",
          scope: "org",
          scopeId: "org-1",
          label: "Partner API",
          baseUrl: "https://partner-api.example.test",
          auth: { type: "bearer", credentialKey: "PARTNER_TOKEN" },
          docsUrls: [],
          allowedHostSuffixes: ["files.example.test"],
          defaultHeaders: {},
          notes: "",
          createdAt: 0,
          updatedAt: 0,
          addressApproved: true,
          ...provider,
        },
      ],
      resolveCredential: async ({ key }) => ({
        key,
        value: "partner-token",
        source: "app_local",
        provider: "partner-api",
        scope: "org",
        scopeId: "org-1",
      }),
    }).executeRequest({ provider: "partner-api", path });
  }

  it.each([
    ["allowed", "https://partner-api.example.test", false],
    ["unlisted", "https://partner-api.example.test", true],
    ["unlisted", "http://partner-api.example.test", true],
  ])(
    "sends a custom provider key when its address is %s: %s, approved %s",
    async (policy, baseUrl, addressApproved) => {
      keyAddressPolicy.mockResolvedValueOnce(policy);
      await requestPartner({ baseUrl, addressApproved });
      expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledTimes(1);
      expect(keyAddressPolicy).toHaveBeenCalledWith(
        { name: "PARTNER_TOKEN", scope: "org", scopeId: "org-1" },
        `${baseUrl}/records`,
      );
    },
  );

  it.each([
    {
      policy: "unlisted",
      addressApproved: false,
      path: "/records",
      errorCode: "provider_address_approval_required",
    },
    {
      policy: "refused",
      addressApproved: true,
      path: "/records",
      errorCode: "key_address_not_allowed",
    },
    {
      policy: "unlisted",
      addressApproved: true,
      path: "http://files.example.test/records",
      errorCode: "key_needs_https",
    },
  ])(
    "keeps a custom provider key back with $errorCode",
    async ({ policy, addressApproved, path, errorCode }) => {
      keyAddressPolicy.mockResolvedValue(policy);
      await expect(
        requestPartner({ addressApproved }, path),
      ).rejects.toMatchObject({ errorCode });
      expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      description: "a different workspace connection",
      endpointScope: "org",
      endpointScopeId: "org-1",
      credentialScope: "org",
      credentialScopeId: "org-1",
      endpointConnectionId: "conn-a",
      credentialConnectionId: "conn-b",
      error: /bound to that exact connection/i,
    },
    {
      description: "a different scope in the same workspace connection",
      endpointScope: "user",
      endpointScopeId: "ada@example.com",
      credentialScope: "org",
      credentialScopeId: "org-1",
      endpointConnectionId: "conn-a",
      credentialConnectionId: "conn-a",
      error: /user-controlled endpoint/i,
    },
  ])("rejects $description before fetch", async (scenario) => {
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "brain",
      providerIds: ["gong"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) => ({
        key,
        value:
          key === "GONG_API_BASE"
            ? "https://api.gong.io/v2"
            : `${key.toLowerCase()}-test-value`,
        source: "workspace_connection",
        provider: "gong",
        scope:
          key === "GONG_API_BASE"
            ? scenario.endpointScope
            : scenario.credentialScope,
        scopeId:
          key === "GONG_API_BASE"
            ? scenario.endpointScopeId
            : scenario.credentialScopeId,
        connectionId:
          key === "GONG_API_BASE"
            ? scenario.endpointConnectionId
            : scenario.credentialConnectionId,
      }),
    });

    await expect(
      runtime.executeRequest({ provider: "gong", path: "/calls" }),
    ).rejects.toThrow(scenario.error);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a Slack send as failed when the body says ok:false, even though the HTTP status is 200", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "SLACK_BOT_TOKEN" ? "xoxb-test-token" : null,
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "dispatch",
      providerIds: ["slack"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.executeRequest({
      provider: "slack",
      method: "POST",
      path: "/chat.postMessage",
      body: { channel: "D0BPPCV7T0C", text: "summary" },
    })) as { response: { ok: boolean; status: number } };

    expect(result.response.ok).toBe(false);
  });

  it("preserves a body-level provider failure when saving the response to a file", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "SLACK_BOT_TOKEN" ? "xoxb-test-token" : null,
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "dispatch",
      providerIds: ["slack"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.executeRequest({
      provider: "slack",
      method: "POST",
      path: "/chat.postMessage",
      body: { channel: "D0BPPCV7T0C", text: "summary" },
      saveToFile: "scratch/slack-response.json",
    })) as { ok: boolean; status: number };

    expect(result).toMatchObject({ ok: false, status: 200 });
    expect(writeWorkspaceFile).toHaveBeenCalledTimes(1);
  });

  it("refuses to save a body-level provider failure as a durable file", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "SLACK_BOT_TOKEN" ? "xoxb-test-token" : null,
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "dispatch",
      providerIds: ["slack"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "slack",
        method: "POST",
        path: "/chat.postMessage",
        body: { channel: "D0BPPCV7T0C", text: "summary" },
        saveToFile: "exports/slack-response.json",
      }),
    ).rejects.toThrow("Refusing to save a failed provider response");
    expect(writeWorkspaceFile).not.toHaveBeenCalled();
  });

  it("injects Clay's public API key with the official header", async () => {
    const fakeKey = "clay-test-example-key";
    resolveCredential.mockImplementation(async (key: string) =>
      key === "CLAY_PUBLIC_API_KEY" ? fakeKey : null,
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["clay"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "clay",
      path: "/me",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.clay.com/public/v0/me",
      expect.objectContaining({
        headers: expect.objectContaining({
          "clay-api-key": fakeKey,
        }),
      }),
    );
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<
      string,
      string
    >;
    expect(headers).not.toHaveProperty("Authorization");
  });

  it("drops method-override headers so a GET cannot be tunneled to a write", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    resolveCredential.mockImplementation(async (key: string) =>
      key === "CLAY_PUBLIC_API_KEY" ? "clay-test-example-key" : null,
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["clay"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "clay",
      path: "/me",
      headers: {
        "X-HTTP-Method-Override": "DELETE",
        "x-http-method": "DELETE",
        "X-Method-Override": "DELETE",
        "X-Request-Id": "keep-me",
      },
    });

    const headers = (fetchMock.mock.calls.at(-1)?.[1]?.headers ?? {}) as Record<
      string,
      string
    >;
    const names = Object.keys(headers).map((name) => name.toLowerCase());
    expect(names).not.toContain("x-http-method-override");
    expect(names).not.toContain("x-http-method");
    expect(names).not.toContain("x-method-override");
    expect(names).toContain("x-request-id");
  });

  it("prefers Figma OAuth and falls back to a scoped PAT", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ name: "Example" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    resolveCredential.mockImplementation(async (key: string) =>
      key === "FIGMA_ACCESS_TOKEN" ? "figma-test-example" : null,
    );
    const runtime = createProviderApiRuntime({
      appId: "design",
      providerIds: ["figma"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({ provider: "figma", path: "/files/example" });
    expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
      "X-Figma-Token": "figma-test-example",
    });

    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "figma-user",
        displayName: "Figma user",
        tokens: { access_token: "figma-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "figma-connection",
        label: "Figma user",
        accountId: "figma-user",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    await runtime.executeRequest({
      provider: "figma",
      path: "/files/example",
      connectionId: "figma-connection",
    });
    const oauthHeaders = fetchMock.mock.calls.at(-1)?.[1]?.headers as Record<
      string,
      string
    >;
    expect(oauthHeaders.Authorization).toBe("Bearer figma-oauth-example");
    expect(oauthHeaders).not.toHaveProperty("X-Figma-Token");
  });

  it("uses a shared GitHub OAuth connection while retaining token fallback", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "octocat",
        displayName: "Octo Cat",
        tokens: { access_token: "github-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "github-connection",
        label: "Octo Cat",
        accountId: "octocat",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "github",
      path: "/user",
      connectionId: "github-connection",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/user",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer github-oauth-example",
        }),
      }),
    );
  });

  it("never falls back to another connection's GitHub token when the selected connection has none", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: { id: "conn-a", label: "A", scopes: [] },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const lookups: Array<string | null | undefined> = [];
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      // Models the real resolver: only the unselected connection holds a key.
      resolveCredential: async (lookup) => {
        lookups.push(lookup.connectionId);
        return lookup.connectionId === "conn-a"
          ? null
          : {
              key: lookup.key,
              value: "other-connection-token",
              source: "workspace_connection",
              provider: lookup.provider,
            };
      },
    });

    await expect(
      runtime.executeRequest({
        provider: "github",
        path: "/user",
        connectionId: "conn-a",
      }),
    ).rejects.toThrow();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(lookups.length).toBeGreaterThan(0);
    expect(lookups.every((id) => id === "conn-a")).toBe(true);
  });

  it("prefers a shared GitHub OAuth connection over Analytics' legacy token resolver", async () => {
    resolveCredential.mockResolvedValue({
      key: "GITHUB_TOKEN",
      value: "legacy-github-token",
      source: "analytics_local",
      provider: "github",
    });
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "octocat",
        displayName: "Octo Cat",
        tokens: { access_token: "github-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "github-connection",
        label: "Octo Cat",
        accountId: "octocat",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async (lookup) => {
        const credential = await resolveCredential(lookup.key);
        return credential;
      },
    });

    await runtime.executeRequest({
      provider: "github",
      path: "/user",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/user",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer github-oauth-example",
        }),
      }),
    );
    expect(resolveCredential).not.toHaveBeenCalled();
  });

  it("never falls back to an admin Figma token after an explicit connection fails", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "FIGMA_ACCESS_TOKEN" ? "admin-token-must-not-be-used" : null,
    );
    const runtime = createProviderApiRuntime({
      appId: "design",
      providerIds: ["figma"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "figma",
        path: "/files/explicit-connection",
        connectionId: "figma-denied",
      }),
    ).rejects.toThrow(/No matching workspace connection/i);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("turns a missing OAuth workspace connection into a contextual request", async () => {
    const runtime = createProviderApiRuntime({
      appId: "mail",
      providerIds: ["gmail"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "gmail",
        path: "/users/me/profile",
        connectionId: "gmail-missing",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "gmail",
      reason: "connect",
      appId: "mail",
    });
  });

  it("marks missing Google Drive connections as workspace connections", async () => {
    const runtime = createProviderApiRuntime({
      appId: "dispatch",
      providerIds: ["google_drive"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({ provider: "google_drive", path: "/files" })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_drive",
      reason: "connect",
      appId: "dispatch",
      source: {
        id: "google_drive",
        kind: "workspace_connection",
        label: "Google Drive",
      },
    });
  });

  it("marks missing Google Sheets connections as workspace connections", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "ada@example.com",
        displayName: "Ada",
        tokens: {
          access_token: "ungranted-sheets-access",
          expiry_date: Date.now() + 300_000,
        },
      },
    ]);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({ provider: "google_sheets", path: "/spreadsheets" })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "connect",
      appId: "analytics",
      source: {
        id: "google_sheets",
        kind: "workspace_connection",
        label: "Google Sheets",
      },
    });
    expect(listOAuthAccountsByOwner).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses an app-granted Sheets connection when the caller omits its id", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "granted-sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "ada@example.com",
        displayName: "Ada",
        tokens: {
          access_token: "granted-sheets-access",
          expiry_date: Date.now() + 300_000,
        },
      },
    ]);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "google_sheets",
      path: "/spreadsheets",
    });

    // Sheets writes into the token owner's Drive, so another member's
    // org-shared connection must never resolve for this caller.
    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics",
        provider: "google_sheets",
        connectionOwnerEmail: "ada@example.com",
        requireConnected: true,
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://sheets.googleapis.com/v4/spreadsheets",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer granted-sheets-access",
        }),
      }),
    );
  });

  it("uses a legacy Google token for an implicitly selected Sheets connection", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "granted-sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "legacy-google-access",
                expiry_date: Date.now() + 300_000,
                scope: "https://www.googleapis.com/auth/drive.file",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "google_sheets",
      path: "/spreadsheets/sheet-1/values/A1",
    });

    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics",
        provider: "google_sheets",
        requireConnected: true,
      }),
    );
    expect(listOAuthAccountsByOwner).toHaveBeenNthCalledWith(
      1,
      "google_sheets",
      "ada@example.com",
    );
    expect(listOAuthAccountsByOwner).toHaveBeenNthCalledWith(
      2,
      "google",
      "ada@example.com",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/A1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer legacy-google-access",
        }),
      }),
    );
  });

  it("rejects absolute URLs outside the Google Sheets API host", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "https://gmail.googleapis.com/gmail/v1/users/me/profile",
      })
      .catch((error) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toMatch(/configured provider host/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(listOAuthAccountsByOwner).not.toHaveBeenCalled();
  });

  it("uses an unexpired legacy Google token for an existing Sheets connection", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "legacy-google-access",
                expiry_date: Date.now() + 300_000,
                scope:
                  "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/drive.file",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "google_sheets",
      path: "/spreadsheets/sheet-1/values/A1",
      connectionId: "sheets-connection",
    });

    expect(listOAuthAccountsByOwner).toHaveBeenNthCalledWith(
      1,
      "google_sheets",
      "ada@example.com",
    );
    expect(listOAuthAccountsByOwner).toHaveBeenNthCalledWith(
      2,
      "google",
      "ada@example.com",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/A1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer legacy-google-access",
        }),
      }),
    );
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("requires Google Sheets reauthorization when an expired legacy token has no refresh token", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        status: "connected",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "expired-legacy-google-access",
                expiry_date: Date.now() - 1,
                scope: "https://www.googleapis.com/auth/drive.file",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets/sheet-1/values/A1",
        connectionId: "sheets-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("refreshes a near-expiry legacy Google token through the shared OAuth path", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "google-client-secret"
          : null,
    );
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "near-expiry-legacy-google-access",
                refresh_token: "legacy-google-refresh",
                expiry_date: Date.now() + 30_000,
                scope: "https://www.googleapis.com/auth/drive.file",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "refreshed-legacy-google-access",
            expires_in: 3600,
            token_type: "Bearer",
            scope: "https://www.googleapis.com/auth/drive.file",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ values: [["ok"]] }), { status: 200 }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "google_sheets",
      path: "/spreadsheets/sheet-1/values/A1",
      connectionId: "sheets-connection",
    });

    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "google",
      "ada@example.com",
      expect.objectContaining({
        access_token: "refreshed-legacy-google-access",
      }),
      "ada@example.com",
    );
    expect(fetchMock).toHaveBeenLastCalledWith(
      "https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/A1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer refreshed-legacy-google-access",
        }),
      }),
    );
  });

  it("preserves the shared Google token when a legacy Sheets refresh is permanently rejected", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "google-client-secret"
          : null,
    );
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "expired-legacy-google-access",
                refresh_token: "legacy-google-refresh",
                expiry_date: Date.now() - 1,
                scope: "https://www.googleapis.com/auth/drive.file",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: "invalid_grant" }), {
          status: 400,
        }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets/sheet-1/values/A1",
        connectionId: "sheets-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(deleteOAuthTokens).not.toHaveBeenCalled();
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("requires Google Sheets reauthorization when a legacy token lacks drive.file", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "legacy-google-access",
                expiry_date: Date.now() + 300_000,
                scope: "https://www.googleapis.com/auth/gmail.readonly",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets/sheet-1/values/A1",
        connectionId: "sheets-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("requires reauthorization instead of using a legacy token with broader Google scopes", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "broader-legacy-google-access",
                expiry_date: Date.now() + 300_000,
                scope:
                  "openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/gmail.readonly",
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets/sheet-1/values/A1",
        connectionId: "sheets-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("refreshes a dedicated Google Sheets token without touching the shared Google token", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "google-client-secret"
          : null,
    );
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    listOAuthAccountsByOwner.mockImplementation(async (provider: string) =>
      provider === "google_sheets"
        ? [
            {
              accountId: "ada@example.com",
              displayName: "Ada",
              tokens: {
                access_token: "expired-sheets-access",
                refresh_token: "sheets-refresh",
                expiry_date: Date.now() - 1,
              },
            },
          ]
        : [],
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "fresh-sheets-access",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ values: [["ok"]] }), { status: 200 }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "google_sheets",
      path: "/spreadsheets/sheet-1/values/A1",
      connectionId: "sheets-connection",
    });

    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "google_sheets",
      "ada@example.com",
      expect.objectContaining({ access_token: "fresh-sheets-access" }),
      "ada@example.com",
    );
    expect(fetchMock).toHaveBeenLastCalledWith(
      "https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/A1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer fresh-sheets-access",
        }),
      }),
    );
  });

  it("requires Google Sheets reauthorization when the saved grant lacks drive.file", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "sheets-connection",
        label: "Google Sheets",
        status: "connected",
        accountId: "ada@example.com",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets/sheet-1/values/A1",
        connectionId: "sheets-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "google_sheets",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(listOAuthAccountsByOwner).not.toHaveBeenCalled();
  });

  it("turns a missing Slack bearer connection into a contextual request", async () => {
    const runtime = createProviderApiRuntime({
      appId: "dispatch",
      providerIds: ["slack"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({ provider: "slack", path: "/auth.test" })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "slack",
      reason: "connect",
      appId: "dispatch",
      source: {
        id: "slack",
        kind: "workspace_connection",
        label: "Slack",
      },
    });
  });

  it("distinguishes a missing OAuth app grant from a missing connection", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: false,
      connection: {
        id: "gmail-connection",
        label: "Work Gmail",
        status: "connected",
      },
      appAccess: { available: false },
      reason: "The app has not been granted access.",
    });
    const runtime = createProviderApiRuntime({
      appId: "mail",
      providerIds: ["gmail"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "gmail",
        path: "/users/me/profile",
        connectionId: "gmail-connection",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "gmail",
      reason: "grant",
      appId: "mail",
    });
  });

  it("creates a meeting after refreshing an expired Zoom connection", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "ZOOM_CLIENT_ID"
        ? "fake-client-id"
        : key === "ZOOM_CLIENT_SECRET"
          ? "fake-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "fake-account",
        displayName: "Test account",
        tokens: {
          access_token: "fake-expired-access",
          refresh_token: "fake-old-refresh",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "fake-connection",
        label: "Test account",
        accountId: "fake-account",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "fake-new-access",
            refresh_token: "fake-rotated-refresh",
            expires_in: 3600,
            token_type: "bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ topic: "Test meeting" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "calendar",
      providerIds: ["zoom"],
      getCredentialContext: () => credentialContext,
    });

    const result = await runtime.executeRequest({
      provider: "zoom",
      method: "POST",
      path: "/users/me/meetings",
      body: { topic: "Test meeting", type: 2 },
      connectionId: "fake-connection",
    });

    expect(result).toMatchObject({
      response: { status: 200, json: { topic: "Test meeting" } },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://zoom.us/oauth/token");
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: `Basic ${Buffer.from("fake-client-id:fake-client-secret").toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    });
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toBe(
      "grant_type=refresh_token&refresh_token=fake-old-refresh",
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://api.zoom.us/v2/users/me/meetings",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer fake-new-access",
    });
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "zoom",
      "fake-account",
      expect.objectContaining({
        access_token: "fake-new-access",
        refresh_token: "fake-rotated-refresh",
      }),
      credentialContext.userEmail,
    );
  });

  it("fails a Zoom request when refresh credentials are missing or refresh is rejected", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "fake-account",
        tokens: {
          access_token: "fake-expired-access",
          refresh_token: "fake-refresh",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "fake-connection",
        label: "Test account",
        accountId: "fake-account",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "calendar",
      providerIds: ["zoom"],
      getCredentialContext: () => credentialContext,
    });
    const request = () =>
      runtime.executeRequest({
        provider: "zoom",
        method: "POST",
        path: "/users/me/meetings",
        connectionId: "fake-connection",
      });

    resolveSecret.mockImplementation(async (key: string) =>
      key === "ZOOM_CLIENT_ID" ? "fake-client-id" : undefined,
    );
    // oracle-change: names the half of the pair that is actually missing.
    await expect(request()).rejects.toMatchObject({
      reason: "missing",
      method: "oauth-client",
      secretScope: "org",
      credential: "ZOOM_CLIENT_SECRET",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    resolveSecret.mockResolvedValue("fake-credential");
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "sensitive detail" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    await expect(request()).rejects.toThrow("Zoom OAuth refresh failed (401).");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("refreshes Figma OAuth with the v1 token endpoint and preserves rotated refresh tokens", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "FIGMA_CLIENT_ID"
        ? "figma-client-id"
        : key === "FIGMA_CLIENT_SECRET"
          ? "figma-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "figma-user",
        displayName: "Figma user",
        tokens: {
          access_token: "expired-figma-access",
          refresh_token: "figma-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "figma-connection",
        label: "Figma user",
        accountId: "figma-user",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "figma-access-new",
            refresh_token: "figma-refresh-rotated",
            expires_in: 3600,
            token_type: "bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ name: "Design system" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "design",
      providerIds: ["figma"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "figma",
      path: "/files/example",
      connectionId: "figma-connection",
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.figma.com/v1/oauth/token",
    );
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "grant_type=refresh_token",
    );
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "refresh_token=figma-refresh-old",
    );
    expect(resolveSecret).toHaveBeenCalledWith("FIGMA_CLIENT_ID");
    expect(resolveSecret).toHaveBeenCalledWith("FIGMA_CLIENT_SECRET");
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer figma-access-new",
    });
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "figma",
      "figma-user",
      expect.objectContaining({
        access_token: "figma-access-new",
        refresh_token: "figma-refresh-rotated",
      }),
      "ada@example.com",
    );
  });

  it("bounds Figma refresh responses and never exposes provider error detail", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "FIGMA_CLIENT_ID"
        ? "figma-client-id"
        : key === "FIGMA_CLIENT_SECRET"
          ? "figma-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "figma-user",
        displayName: "Figma user",
        tokens: {
          access_token: "expired-figma-access",
          refresh_token: "figma-refresh",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "figma-connection",
        label: "Figma user",
        accountId: "figma-user",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "sensitive provider detail" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "design",
      providerIds: ["figma"],
      getCredentialContext: () => credentialContext,
    });
    const request = runtime.executeRequest({
      provider: "figma",
      path: "/files/example",
      connectionId: "figma-connection",
    });

    await expect(request).rejects.toThrow("Figma OAuth refresh failed (401).");
    await expect(request).rejects.not.toThrow("sensitive provider detail");
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);

    fetchMock.mockResolvedValueOnce(
      new Response("{}", {
        status: 200,
        headers: { "content-length": String(300 * 1024) },
      }),
    );
    await expect(
      runtime.executeRequest({
        provider: "figma",
        path: "/files/example",
        connectionId: "figma-connection",
      }),
    ).rejects.toThrow("Figma OAuth refresh response exceeded the size limit.");
  });

  it("refreshes Notion OAuth with scoped client credentials when env is absent", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "NOTION_CLIENT_ID"
        ? "vault-notion-client-id"
        : key === "NOTION_CLIENT_SECRET"
          ? "vault-notion-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "notion-user",
        displayName: "Notion user",
        tokens: {
          access_token: "expired-notion-access",
          refresh_token: "notion-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "notion-connection",
        label: "Notion user",
        accountId: "notion-user",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "notion-access-new",
            refresh_token: "notion-refresh-rotated",
            expires_in: 3600,
            token_type: "bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "content",
      providerIds: ["notion"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "notion",
      path: "/search",
      method: "POST",
      body: {},
      connectionId: "notion-connection",
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.notion.com/v1/oauth/token",
    );
    expect(resolveSecret).toHaveBeenCalledWith("NOTION_CLIENT_ID");
    expect(resolveSecret).toHaveBeenCalledWith("NOTION_CLIENT_SECRET");
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "notion",
      "notion-user",
      expect.objectContaining({
        access_token: "notion-access-new",
        refresh_token: "notion-refresh-rotated",
      }),
      "ada@example.com",
    );
  });

  it("reports Notion refresh failures by status without provider detail", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "NOTION_CLIENT_ID"
        ? "vault-notion-client-id"
        : key === "NOTION_CLIENT_SECRET"
          ? "vault-notion-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "notion-user",
        displayName: "Notion user",
        tokens: {
          access_token: "expired-notion-access",
          refresh_token: "notion-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "notion-connection",
        label: "Notion user",
        accountId: "notion-user",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: "sensitive Notion provider detail" }),
        { status: 400, headers: { "content-type": "application/json" } },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "content",
      providerIds: ["notion"],
      getCredentialContext: () => credentialContext,
    });
    const request = runtime.executeRequest({
      provider: "notion",
      path: "/search",
      method: "POST",
      body: {},
      connectionId: "notion-connection",
    });

    await expect(request).rejects.toThrow("Notion OAuth refresh failed (400).");
    await expect(request).rejects.not.toThrow(
      "sensitive Notion provider detail",
    );
  });

  it("binds Google Slides requests to the selected Google Drive workspace connection", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-2",
        displayName: "Work Google",
        tokens: { access_token: "google-slides-oauth" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "drive-connection-2",
        label: "Work Google",
        accountId: "google-account-2",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["google_slides"],
      getCredentialContext: () => credentialContext,
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await runtime.executeRequest({
      provider: "google_slides",
      path: "/presentations/deck-1",
      connectionId: "drive-connection-2",
    });

    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith({
      appId: "slides",
      provider: "google_drive",
      connectionId: "drive-connection-2",
      requireConnected: true,
    });
    expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
      Authorization: "Bearer google-slides-oauth",
    });
  });

  it("routes Jira OAuth requests through the connected Atlassian cloud site", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "cloud-1",
        displayName: "Jira One",
        tokens: { access_token: "jira-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "jira-connection",
        label: "Jira One",
        accountId: "cloud-1",
        ownerEmail: "connector@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          atlassianApiBaseUrl: "https://api.atlassian.com/ex/jira/cloud-1",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["jira"],
      getCredentialContext: () => credentialContext,
    });

    const result = await runtime.executeRequest({
      provider: "jira",
      path: "/rest/api/3/project",
      connectionId: "jira-connection",
    });
    expect(result).toMatchObject({
      request: {
        credentialSources: [
          {
            source: "oauth_token",
            method: "oauth",
            grantType: "user",
            secretScope: "org",
          },
        ],
      },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.atlassian.com/ex/jira/cloud-1/rest/api/3/project",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer jira-oauth-example",
        }),
      }),
    );
    expect(listOAuthAccountsByOwner).toHaveBeenCalledWith(
      "jira",
      "connector@example.com",
    );
    expect(assertCredentialCanReachEndpoint).toHaveBeenCalledWith(
      {
        scope: "org",
        scopeId: "org-1",
        source: "workspace_connection",
        connectionId: "jira-connection",
      },
      expect.objectContaining({
        source: "oauth_token",
        scope: "org",
        scopeId: "org-1",
        connectionId: "jira-connection",
      }),
      "JIRA_OAUTH_TOKEN",
    );
  });

  it("rejects personal Jira credentials for an OAuth connection endpoint without its OAuth account binding", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "jira-oauth-connection",
        label: "Jira One",
        accountId: null,
        ownerEmail: "connector@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          atlassianApiBaseUrl: "https://api.atlassian.com/ex/jira/cloud-1",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["jira"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) => ({
        key,
        value: `${key.toLowerCase()}-personal-value`,
        source: "app_local",
        provider: "jira",
        scope: "user",
        scopeId: "ada@example.com",
      }),
    });

    await expect(
      runtime.executeRequest({
        provider: "jira",
        path: "/rest/api/3/project",
        connectionId: "jira-oauth-connection",
      }),
    ).rejects.toThrow(/bound to that exact connection/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to explicit Jira basic credentials for legacy connections", async () => {
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "jira-legacy",
        label: "Legacy Jira",
        accountId: null,
        config: { credentialMode: "api_key" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const resolveConnectionCredential = vi.fn(
      async ({ key }: { key: string }) => {
        const value =
          {
            JIRA_BASE_URL: "https://legacy.atlassian.net",
            JIRA_USER_EMAIL: "ada@example.com",
            JIRA_API_TOKEN: "jira-api-token",
          }[key] ?? null;
        return value
          ? {
              key,
              value,
              provider: "jira",
              source: "workspace_connection",
              scope: "org",
              scopeId: "org-1",
              connectionId: "jira-legacy",
            }
          : null;
      },
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["jira"],
      getCredentialContext: () => credentialContext,
      resolveCredential: resolveConnectionCredential,
    });

    await runtime.executeRequest({
      provider: "jira",
      path: "/rest/api/3/project",
      connectionId: "jira-legacy",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://legacy.atlassian.net/rest/api/3/project",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: `Basic ${Buffer.from("ada@example.com:jira-api-token").toString("base64")}`,
        }),
      }),
    );
    expect(resolveConnectionCredential).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "JIRA_BASE_URL",
        connectionId: "jira-legacy",
        workspaceProvider: "jira",
      }),
    );
  });

  it("propagates rotated Jira refresh tokens across sites linked to one grant", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "JIRA_CLIENT_ID"
        ? "jira-client-id"
        : key === "JIRA_CLIENT_SECRET"
          ? "jira-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "cloud-1",
        displayName: "Jira One",
        tokens: {
          access_token: "expired-jira-access",
          refresh_token: "jira-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
      {
        accountId: "cloud-2",
        displayName: "Jira Two",
        tokens: { refresh_token: "jira-refresh-old" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "jira-connection",
        label: "Jira One",
        accountId: "cloud-1",
        ownerEmail: "connector@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          atlassianApiBaseUrl: "https://api.atlassian.com/ex/jira/cloud-1",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "jira-access-new",
            refresh_token: "jira-refresh-rotated",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ values: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["jira"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "jira",
      path: "/rest/api/3/project",
      connectionId: "jira-connection",
    });

    expect(saveOAuthTokens).toHaveBeenNthCalledWith(
      1,
      "jira",
      "cloud-1",
      expect.objectContaining({
        access_token: "jira-access-new",
        refresh_token: "jira-refresh-rotated",
      }),
      "connector@example.com",
    );
    expect(saveOAuthTokens).toHaveBeenNthCalledWith(
      2,
      "jira",
      "cloud-2",
      expect.objectContaining({
        access_token: "jira-access-new",
        refresh_token: "jira-refresh-rotated",
      }),
      "connector@example.com",
    );
  });

  it("uses a granted HubSpot OAuth connection by default", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "12345",
        displayName: "example.hubspot.com",
        tokens: { access_token: "hubspot-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "hubspot-connection",
        label: "example.hubspot.com",
        accountId: "12345",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.hubapi.com/crm/v3/objects/deals",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer hubspot-oauth-example",
        }),
      }),
    );
  });

  it("uses a granted Salesforce OAuth connection at its validated instance URL", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: { access_token: "salesforce-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "salesforce-connection",
        label: "acme.my.salesforce.com",
        accountId: "00Dexample::scoped-owner",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          salesforceInstanceUrl: "https://acme.my.salesforce.com",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "salesforce",
      path: "/services/data/v60.0/sobjects/Account",
      connectionId: "salesforce-connection",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://acme.my.salesforce.com/services/data/v60.0/sobjects/Account",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer salesforce-oauth-example",
        }),
      }),
    );
  });

  it("requires a Salesforce workspace connectionId before resolving a request", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: { access_token: "salesforce-oauth-example" },
      },
    ]);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "salesforce",
        path: "/services/data/v60.0/sobjects/Account",
      }),
    ).rejects.toThrow(
      "Salesforce Provider API requests require a workspace connectionId.",
    );

    expect(resolveWorkspaceConnectionForApp).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a dbt workspace connectionId before resolving its bearer token", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["dbt"],
      getCredentialContext: () => credentialContext,
    });

    for (const connectionId of [undefined, " "]) {
      await expect(
        resolveProviderApiBearerToken(runtime, {
          provider: "dbt",
          connectionId,
        }),
      ).rejects.toThrow(
        "dbt Semantic Layer Provider API requests require a workspace connectionId.",
      );
    }
    expect(resolveWorkspaceConnectionForApp).not.toHaveBeenCalled();
  });

  it("keeps a Salesforce OAuth token on its exact connection instance", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: { access_token: "salesforce-oauth-example" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "salesforce-connection",
        label: "acme.my.salesforce.com",
        accountId: "00Dexample::scoped-owner",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          salesforceInstanceUrl: "https://acme.my.salesforce.com",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "salesforce",
        path: "https://other.my.salesforce.com/services/data/v60.0/query",
        connectionId: "salesforce-connection",
      }),
    ).rejects.toThrow(/must stay on the configured provider host/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("documents Salesforce Provider API examples with a concrete API version", () => {
    const examples = getProviderApiConfig("salesforce").examples ?? [];
    expect(examples.map((example) => example.path)).toEqual(
      expect.arrayContaining([
        "/services/data/v60.0/sobjects/Account",
        "/services/data/v60.0/query",
      ]),
    );
  });

  it("documents Brain-compatible Gong account-call queries with complete CRM context", () => {
    const gong = getProviderApiConfig("gong");
    const extensiveExample = gong.examples?.find(
      (example) => example.path === "/calls/extensive",
    );
    const accountRecipe = gong.corpusRecipes?.find(
      (recipe) =>
        recipe.label === "Find Gong calls for an account with CRM context",
    );

    expect(extensiveExample?.body).toMatchObject({
      filter: {
        fromDateTime: "<start-iso-date-time>",
        toDateTime: "<end-iso-date-time>",
      },
      contentSelector: {
        context: "Extended",
        contextTiming: ["TimeOfCall"],
        exposedFields: {
          parties: true,
          content: { brief: true, keyPoints: true },
        },
      },
    });
    expect(accountRecipe).toMatchObject({
      request: {
        method: "POST",
        path: "/calls/extensive",
        body: {
          filter: {
            fromDateTime: "<start-iso-date-time>",
            toDateTime: "<end-iso-date-time>",
          },
          contentSelector: {
            context: "Extended",
            contextTiming: ["TimeOfCall"],
            exposedFields: {
              parties: true,
              content: { brief: true, keyPoints: true },
            },
          },
        },
      },
      pagination: {
        itemsPath: "calls",
        nextCursorPath: "records.cursor",
        cursorBodyPath: "cursor",
        maxPages: 200,
      },
    });

    const guidance = [
      ...(gong.notes ?? []),
      ...(accountRecipe?.workflow ?? []),
    ].join(" ");
    expect(guidance).toContain("organization's Gong credentials");
    expect(guidance).toContain("personal Gong seat");
    expect(accountRecipe?.workflow.join(" ")).toContain("providerFetchAll");
    expect(guidance).toContain("customer versus prospect");
    expect(guidance).toContain("unclassified");
    expect(guidance).toContain("truncated");
    expect(accountRecipe?.workflow.join(" ")).toContain("hasMore");
    expect(accountRecipe?.workflow.join(" ")).toContain("stoppedReason");
    expect(JSON.stringify(gong.corpusRecipes)).not.toContain(
      "provider-corpus-job",
    );
  });

  it("refreshes Salesforce OAuth before calling the connection instance", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "SALESFORCE_CLIENT_ID"
        ? "salesforce-client-id"
        : key === "SALESFORCE_CLIENT_SECRET"
          ? "salesforce-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: {
          access_token: "expired-salesforce-access",
          refresh_token: "salesforce-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "salesforce-connection",
        label: "acme.my.salesforce.com",
        accountId: "00Dexample::scoped-owner",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          salesforceInstanceUrl: "https://acme.my.salesforce.com",
          salesforceLoginUrl: "https://test.salesforce.com",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "salesforce-access-new",
            refresh_token: "salesforce-refresh-rotated",
            expires_in: 7200,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ records: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "salesforce",
      path: "/services/data/v60.0/query",
      connectionId: "salesforce-connection",
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://test.salesforce.com/services/oauth2/token",
    );
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "grant_type=refresh_token",
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://acme.my.salesforce.com/services/data/v60.0/query",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer salesforce-access-new",
    });
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "salesforce",
      "00Dexample::scoped-owner",
      expect.objectContaining({
        access_token: "salesforce-access-new",
        refresh_token: "salesforce-refresh-rotated",
      }),
      "ada@example.com",
    );
  });

  it("names the missing Salesforce OAuth app key only when one is half saved", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: {
          access_token: "expired-salesforce-access",
          refresh_token: "salesforce-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "salesforce-connection",
        label: "acme.my.salesforce.com",
        accountId: "00Dexample::scoped-owner",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          salesforceInstanceUrl: "https://acme.my.salesforce.com",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });
    const request = () =>
      runtime.executeRequest({
        provider: "salesforce",
        path: "/services/data/v60.0/query",
        connectionId: "salesforce-connection",
      });
    const missing = {
      reason: "missing",
      method: "oauth-client",
      secretScope: "org",
    };

    resolveSecret.mockResolvedValue(null);
    await expect(request()).rejects.toMatchObject({
      ...missing,
      credential: undefined,
    });

    resolveSecret.mockImplementation(async (key: string) =>
      key === "SALESFORCE_CONSUMER_KEY" ? "fake-consumer-key" : null,
    );
    await expect(request()).rejects.toMatchObject({
      ...missing,
      credential: "SALESFORCE_CONSUMER_SECRET",
    });

    resolveSecret.mockImplementation(async (key: string) =>
      key === "SALESFORCE_CONSUMER_KEY" || key === "SALESFORCE_CLIENT_SECRET"
        ? "fake-half"
        : null,
    );
    await expect(request()).rejects.toMatchObject({
      ...missing,
      credential: undefined,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refreshes Salesforce OAuth using Consumer Key/Secret when CLIENT_ID/SECRET are unset", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "SALESFORCE_CONSUMER_KEY"
        ? "salesforce-consumer-key"
        : key === "SALESFORCE_CONSUMER_SECRET"
          ? "salesforce-consumer-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "00Dexample::scoped-owner",
        displayName: "acme.my.salesforce.com",
        tokens: {
          access_token: "expired-salesforce-access",
          refresh_token: "salesforce-refresh-old",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "salesforce-connection",
        label: "acme.my.salesforce.com",
        accountId: "00Dexample::scoped-owner",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        config: {
          credentialMode: "oauth",
          salesforceInstanceUrl: "https://acme.my.salesforce.com",
          salesforceLoginUrl: "https://test.salesforce.com",
        },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "salesforce-access-new",
            refresh_token: "salesforce-refresh-rotated",
            expires_in: 7200,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ records: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "crm",
      providerIds: ["salesforce"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "salesforce",
      path: "/services/data/v60.0/query",
      connectionId: "salesforce-connection",
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://test.salesforce.com/services/oauth2/token",
    );
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "client_id=salesforce-consumer-key",
    );
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "client_secret=salesforce-consumer-secret",
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://acme.my.salesforce.com/services/data/v60.0/query",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer salesforce-access-new",
    });
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "salesforce",
      "00Dexample::scoped-owner",
      expect.objectContaining({
        access_token: "salesforce-access-new",
        refresh_token: "salesforce-refresh-rotated",
      }),
      "ada@example.com",
    );
  });

  it("resolves a connection-bound OAuth token for trusted UI bridges", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-2",
        displayName: "Work Google",
        tokens: { access_token: "google-picker-oauth" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "drive-connection-2",
        label: "Work Google",
        accountId: "google-account-2",
      },
      appAccess: { available: true },
      reason: "Available.",
    });

    await expect(
      resolveProviderApiOAuthAccessToken(
        {
          provider: "google_drive",
          connectionId: "drive-connection-2",
        },
        {
          appId: "slides",
          providerIds: ["google_drive"],
          getCredentialContext: () => credentialContext,
        },
      ),
    ).resolves.toEqual({
      accessToken: "google-picker-oauth",
      accountId: "google-account-2",
      accountLabel: "Work Google",
      connectionId: "drive-connection-2",
      connectionLabel: "Work Google",
    });
  });

  it("uses the personal Google OAuth grant for BigQuery provider requests", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-1",
        displayName: "Analyst Google",
        tokens: { access_token: "bigquery-user-oauth" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "bigquery-connection-1",
        label: "Analyst Google",
        accountId: "google-account-1",
        ownerEmail: "ada@example.com",
        config: { credentialMode: "oauth" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });

    await expect(
      resolveProviderApiOAuthAccessToken(
        { provider: "bigquery", connectionId: "bigquery-connection-1" },
        {
          appId: "analytics",
          providerIds: ["bigquery"],
          getCredentialContext: () => credentialContext,
        },
      ),
    ).resolves.toMatchObject({
      accessToken: "bigquery-user-oauth",
      accountId: "google-account-1",
      connectionId: "bigquery-connection-1",
    });
    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "bigquery",
        connectionId: "bigquery-connection-1",
        connectionOwnerEmail: "ada@example.com",
      }),
    );
  });

  it("selects the matching same-owner BigQuery connection by account id", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-work-account",
        displayName: "Work Google",
        tokens: { access_token: "bigquery-work-oauth" },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "bigquery-work-connection",
        label: "Work Google",
        accountId: "google-work-account",
        ownerEmail: "ada@example.com",
        config: { credentialMode: "oauth" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });

    await expect(
      resolveProviderApiOAuthAccessToken(
        { provider: "bigquery", accountId: "google-work-account" },
        {
          appId: "analytics",
          providerIds: ["bigquery"],
          getCredentialContext: () => credentialContext,
        },
      ),
    ).resolves.toMatchObject({
      accessToken: "bigquery-work-oauth",
      accountId: "google-work-account",
      connectionId: "bigquery-work-connection",
    });
    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics",
        provider: "bigquery",
        connectionOwnerEmail: "ada@example.com",
        accountId: "google-work-account",
      }),
    );
  });

  it("does not use the service account when an explicit BigQuery account is missing", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const serviceAccountJson = JSON.stringify({
      type: "service_account",
      client_email: "analytics@example.test",
      private_key: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
    });
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "analytics-bigquery-explicit-account-missing-test",
      providerIds: ["bigquery"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) =>
        key === "GOOGLE_APPLICATION_CREDENTIALS_JSON"
          ? {
              key,
              value: serviceAccountJson,
              source: "app_local",
              scope: "org",
              scopeId: "org-1",
            }
          : null,
    });

    await expect(
      runtime.executeRequest({
        provider: "bigquery",
        method: "GET",
        path: "/projects/test-project/datasets",
        accountId: "missing-google-account",
      }),
    ).rejects.toThrow(/No matching workspace connection/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the service account for org-only BigQuery provider requests", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const serviceAccountJson = JSON.stringify({
      type: "service_account",
      client_email: "analytics@example.test",
      private_key: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
    });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        if (String(input) === "https://oauth2.googleapis.com/token") {
          return new Response(
            JSON.stringify({ access_token: "org-service-account-token" }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ tables: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["bigquery"],
      getCredentialContext: () => ({
        ...credentialContext,
        credentialScope: "org",
      }),
      resolveCredential: async ({ key }) =>
        key === "GOOGLE_APPLICATION_CREDENTIALS_JSON"
          ? {
              key,
              value: serviceAccountJson,
              source: "app_local",
              scope: "org",
              scopeId: "org-1",
            }
          : null,
    });

    await expect(
      runtime.executeRequest({
        provider: "bigquery",
        method: "GET",
        path: "/projects/test-project/datasets",
      }),
    ).resolves.toMatchObject({ response: { json: { tables: [] } } });

    expect(fetchMock).toHaveBeenLastCalledWith(
      "https://bigquery.googleapis.com/bigquery/v2/projects/test-project/datasets",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer org-service-account-token",
        }),
      }),
    );
    expect(resolveWorkspaceConnectionForApp).not.toHaveBeenCalled();
    expect(listOAuthAccountsByOwner).not.toHaveBeenCalled();
  });

  it("falls back to the service account when implicit BigQuery OAuth needs reauthorization", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const serviceAccountJson = JSON.stringify({
      type: "service_account",
      client_email: "analytics@example.test",
      private_key: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
    });
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "vault-google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "vault-google-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-1",
        displayName: "Analyst Google",
        tokens: {
          access_token: "expired-google-access-token",
          refresh_token: "invalid-google-refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "bigquery-connection-1",
        label: "Analyst Google",
        accountId: "google-account-1",
        ownerEmail: "ada@example.com",
        config: { credentialMode: "oauth" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        if (String(input) === "https://oauth2.googleapis.com/token") {
          const body = new URLSearchParams(String(init?.body));
          if (body.get("grant_type") === "refresh_token") {
            return new Response(JSON.stringify({ error: "invalid_grant" }), {
              status: 400,
              headers: { "content-type": "application/json" },
            });
          }
          return new Response(
            JSON.stringify({
              access_token: "service-account-token",
              expires_in: 3600,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ tables: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
    const runtime = createProviderApiRuntime({
      appId: "analytics-bigquery-fallback-test",
      providerIds: ["bigquery"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) =>
        key === "GOOGLE_APPLICATION_CREDENTIALS_JSON"
          ? {
              key,
              value: serviceAccountJson,
              source: "app_local",
              scope: "org",
              scopeId: "org-1",
            }
          : null,
    });

    await expect(
      runtime.executeRequest({
        provider: "bigquery",
        method: "GET",
        path: "/projects/test-project/datasets",
      }),
    ).resolves.toMatchObject({ response: { json: { tables: [] } } });

    expect(resolveWorkspaceConnectionForApp).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "analytics-bigquery-fallback-test",
        provider: "bigquery",
        connectionOwnerEmail: "ada@example.com",
        requireConnected: true,
      }),
    );
    expect(fetchMock).toHaveBeenLastCalledWith(
      "https://bigquery.googleapis.com/bigquery/v2/projects/test-project/datasets",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer service-account-token",
        }),
      }),
    );
  });

  it("keeps an explicitly selected BigQuery OAuth identity on reauthorization failure", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "vault-google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "vault-google-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-1",
        displayName: "Analyst Google",
        tokens: {
          access_token: "expired-google-access-token",
          refresh_token: "invalid-google-refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "bigquery-connection-1",
        label: "Analyst Google",
        accountId: "google-account-1",
        ownerEmail: "ada@example.com",
        config: { credentialMode: "oauth" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: "invalid_grant" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics-bigquery-explicit-selection-test",
      providerIds: ["bigquery"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key }) =>
        key === "GOOGLE_APPLICATION_CREDENTIALS_JSON"
          ? {
              key,
              value: "service-account-json",
              source: "app_local",
              scope: "org",
              scopeId: "org-1",
            }
          : null,
    });

    for (const selection of [
      { connectionId: "bigquery-connection-1" },
      { accountId: "google-account-1" },
    ]) {
      await expect(
        runtime.executeRequest({
          provider: "bigquery",
          method: "GET",
          path: "/projects/test-project/datasets",
          ...selection,
        }),
      ).rejects.toMatchObject({
        agentConnectionRequired: true,
        provider: "bigquery",
        reason: "reauthorize",
      });
    }

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(deleteOAuthTokens).not.toHaveBeenCalled();
  });

  it("rejects org-only direct BigQuery OAuth token resolution", async () => {
    await expect(
      resolveProviderApiOAuthAccessToken(
        { provider: "bigquery", connectionId: "bigquery-connection-1" },
        {
          appId: "analytics",
          providerIds: ["bigquery"],
          getCredentialContext: () => ({
            ...credentialContext,
            credentialScope: "org",
          }),
        },
      ),
    ).rejects.toThrow(
      "Personal BigQuery OAuth is unavailable for org-only credential scope.",
    );

    expect(resolveWorkspaceConnectionForApp).not.toHaveBeenCalled();
    expect(listOAuthAccountsByOwner).not.toHaveBeenCalled();
  });

  it("preserves the shared Google grant when BigQuery needs reauthorization", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "vault-google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "vault-google-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "google-account-1",
        displayName: "Analyst Google",
        tokens: {
          access_token: "expired-google-access-token",
          refresh_token: "invalid-google-refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "bigquery-connection-1",
        label: "Analyst Google",
        accountId: "google-account-1",
        ownerEmail: "ada@example.com",
        config: { credentialMode: "oauth" },
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "invalid_grant" }), {
        status: 400,
        headers: { "content-type": "application/json" },
      }),
    );

    const failure = await resolveProviderApiOAuthAccessToken(
      { provider: "bigquery", connectionId: "bigquery-connection-1" },
      {
        appId: "analytics",
        providerIds: ["bigquery"],
        getCredentialContext: () => credentialContext,
      },
    ).catch((error: unknown) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "bigquery",
      reason: "reauthorize",
      appId: "analytics",
    });
    expect(deleteOAuthTokens).not.toHaveBeenCalled();
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it("catalogs the Google Slides read-only provider", async () => {
    const runtime = createProviderApiRuntime({
      appId: "creative-context",
      providerIds: ["google_slides"],
      getCredentialContext: () => credentialContext,
    });
    const [slides] = await runtime.listCatalog("google_slides");
    expect(slides).toMatchObject({
      id: "google_slides",
      auth: "oauth-bearer:google",
    });
    expect(slides.notes).toEqual(
      expect.arrayContaining([expect.stringContaining("drive.file")]),
    );
  });

  it("keeps Clay requests on the exact official API origin", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["clay"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "clay",
        path: "https://developers.clay.com/openapi.json",
      }),
    ).rejects.toThrow(/must stay on the configured provider host/);
    await expect(
      runtime.executeRequest({
        provider: "clay",
        path: "https://preview.api.clay.com/public/v0/me",
      }),
    ).rejects.toThrow(/must stay on the configured provider host/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(resolveCredential).not.toHaveBeenCalled();
  });

  it("redacts Clay API keys from provider responses", async () => {
    const fakeKey = "clay-test-example-key";
    resolveCredential.mockImplementation(async (key: string) =>
      key === "CLAY_PUBLIC_API_KEY" ? fakeKey : null,
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          echoedKey: fakeKey,
          message: `request used ${fakeKey}`,
        }),
        {
          status: 401,
          headers: {
            "content-type": "application/json",
            "x-debug-key": fakeKey,
          },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["clay"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.executeRequest({
      provider: "clay",
      path: "/me",
    })) as any;

    expect(result.response.json).toEqual({
      echoedKey: "[redacted]",
      message: "request used [redacted]",
    });
    expect(result.response.headers["x-debug-key"]).toBe("[redacted]");
    expect(JSON.stringify(result)).not.toContain(fakeKey);
  });

  it("attaches Notion sharing guidance to access failures and not to other errors", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "NOTION_API_KEY" ? "notion-test-token" : null,
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["notion"],
      getCredentialContext: () => credentialContext,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "Could not find page" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
    );
    const denied = (await runtime.executeRequest({
      provider: "notion",
      path: "/pages/example",
    })) as any;
    expect(denied.guidance).toContain("••• → Connections");
    expect(denied.guidance).toContain("may not match this app or workspace");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("{}", {
        status: 429,
        headers: { "content-type": "application/json" },
      }),
    );
    const throttled = (await runtime.executeRequest({
      provider: "notion",
      path: "/pages/example",
    })) as any;
    expect(throttled.guidance).not.toContain("••• → Connections");
  });

  it("catalogs Notion search and page reads alongside its connection guidance", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["notion"],
      getCredentialContext: () => credentialContext,
    });

    const [catalogEntry] = (await runtime.listCatalog("notion")) as any[];

    expect(catalogEntry.templateUses).toEqual([
      "analytics",
      "brain",
      "content",
      "dispatch",
      "slides",
    ]);
    expect(catalogEntry.examples).toEqual([
      { label: "Search", method: "POST", path: "/search", body: {} },
      {
        label: "Read page markdown",
        method: "GET",
        path: "/pages/{page_id}/markdown",
      },
    ]);
    expect(catalogEntry.notes[0]).toContain("Notion-side integration label");
    expect(catalogEntry.accessErrorGuidance).toContain("••• → Connections");
  });

  it("exposes Clay's official catalog and docs metadata", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["clay"],
      getCredentialContext: () => credentialContext,
    });

    const [catalogEntry] = (await runtime.listCatalog("clay")) as any[];
    const docs = (await runtime.fetchDocs({ provider: "clay" })) as any;

    expect(catalogEntry).toMatchObject({
      id: "clay",
      defaultBaseUrl: "https://api.clay.com/public/v0",
      auth: "api-key-header:clay-api-key",
      credentialKeys: ["CLAY_PUBLIC_API_KEY"],
      allowedHostSuffixes: [],
      specUrls: ["https://developers.clay.com/openapi.json"],
      templateUses: ["analytics"],
    });
    expect(catalogEntry.docsUrls).toContain(
      "https://developers.clay.com/llms.txt",
    );
    expect(docs.catalog).toEqual(catalogEntry);
    expect(docs.guidance).toContain("Registered docsUrls");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("exposes the TwitterAPI.io catalog entry and sends its API key in X-API-Key to api.twitterapi.io", async () => {
    resolveCredential.mockResolvedValue("twitterapi-io-key-example");
    createSsrfSafeDispatcher.mockResolvedValue({ dispatch: vi.fn() });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "success",
        data: { id: "1", userName: "builderio" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["twitter"],
      getCredentialContext: () => credentialContext,
    });

    const [catalogEntry] = await runtime.listCatalog("twitter");

    expect(catalogEntry).toMatchObject({
      id: "twitter",
      label: "Twitter/X via TwitterAPI.io",
      defaultBaseUrl: "https://api.twitterapi.io",
      auth: "api-key-header:X-API-Key",
      credentialKeys: ["TWITTER_BEARER_TOKEN"],
      docsUrls: ["https://docs.twitterapi.io/"],
      templateUses: ["analytics"],
      examples: [
        {
          label: "Look up a user",
          method: "GET",
          path: "/twitter/user/info",
          query: { userName: "<username>" },
        },
      ],
    });
    expect(getProviderApiConfig("twitter").auth).toEqual({
      type: "api-key-header",
      key: "TWITTER_BEARER_TOKEN",
      header: "X-API-Key",
    });

    await runtime.executeRequest({
      provider: "twitter",
      path: "/twitter/user/info",
      query: { userName: "builderio" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://api.twitterapi.io/twitter/user/info?userName=builderio",
    );
    const headers = fetchMock.mock.calls[0]?.[1]?.headers;
    expect(headers).toMatchObject({
      "X-API-Key": "twitterapi-io-key-example",
    });
    expect(headers).not.toHaveProperty("Authorization");
  });

  it("requests a workspace connection when a custom resolver finds no credential", async () => {
    resolveCredential.mockResolvedValue("local-token");
    describeCredentialScopeGap.mockResolvedValue(null);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async () => null,
    });

    const error = await runtime
      .executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
      })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error).toMatchObject({
      agentConnectionRequired: true,
      provider: "hubspot",
      reason: "connect",
      appId: "analytics",
    });
    expect(resolveCredential).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requests a workspace connection for required credentials with a custom resolver", async () => {
    describeCredentialScopeGap.mockResolvedValue(null);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["jira"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async () => null,
    });

    const error = await runtime
      .executeRequest({ provider: "jira", path: "/rest/api/3/myself" })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error).toMatchObject({
      agentConnectionRequired: true,
      provider: "jira",
      reason: "connect",
      appId: "analytics",
    });
  });

  it("explains an out-of-scope credential instead of reporting it missing", async () => {
    resolveCredential.mockResolvedValue(null);
    describeCredentialScopeGap.mockResolvedValue(
      "Ask an organization owner or admin to save it with Workspace or " +
        "Organization scope. This workspace has it only as a Personal key.",
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const error = await runtime
      .executeRequest({ provider: "hubspot", path: "/crm/v3/objects/deals" })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error?.message).toMatch(
      /^hubspot credential not configured\. Ask an organization owner or admin to save it .* Personal key\. Tried: \S/,
    );
    expect(describeCredentialScopeGap).toHaveBeenCalledWith(
      expect.arrayContaining(["HUBSPOT_ACCESS_TOKEN"]),
      credentialContext,
    );
  });

  it("puts a single required key after the explanation, as the any-key error does", async () => {
    resolveCredential.mockResolvedValue(null);
    describeCredentialScopeGap.mockResolvedValue(
      "Save it in this organization, or switch your active organization " +
        'to "Builder.io", where it\'s saved.',
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["apollo"],
      getCredentialContext: () => credentialContext,
    });

    const error = await runtime
      .executeRequest({ provider: "apollo", path: "/v1/auth/health" })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error?.message).toBe(
      "apollo credential not configured. Save it in this organization, or " +
        'switch your active organization to "Builder.io", where it\'s saved. ' +
        "Tried: APOLLO_API_KEY",
    );
  });

  it("names a single required key alone when there's nothing to explain", async () => {
    resolveCredential.mockResolvedValue(null);
    describeCredentialScopeGap.mockResolvedValue(null);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["apollo"],
      getCredentialContext: () => credentialContext,
    });

    const error = await runtime
      .executeRequest({ provider: "apollo", path: "/v1/auth/health" })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error?.message).toBe(
      "APOLLO_API_KEY isn't set up. Add it in Settings.",
    );
  });

  it("gives no shared-key advice when the selected connection lacks the key", async () => {
    describeCredentialScopeGap.mockResolvedValue("SAVE A SHARED KEY");
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: { id: "conn-a", label: "A", scopes: [] },
      appAccess: { available: true },
      reason: "Available.",
    });
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async () => null,
    });
    const request = (connectionId?: string) =>
      runtime
        .executeRequest({ provider: "github", path: "/user", connectionId })
        .then(
          () => null,
          (err: Error) => err,
        );

    expect((await request())?.message).toContain("SAVE A SHARED KEY");
    describeCredentialScopeGap.mockClear();

    const error = await request("conn-a");

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).not.toContain("SAVE A SHARED KEY");
    expect(describeCredentialScopeGap).not.toHaveBeenCalled();
  });

  it("requests a workspace connection when no credential or scope gap exists", async () => {
    resolveCredential.mockResolvedValue(null);
    describeCredentialScopeGap.mockResolvedValue(null);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const error = await runtime
      .executeRequest({ provider: "hubspot", path: "/crm/v3/objects/deals" })
      .then(
        () => null,
        (err: Error) => err,
      );

    expect(error).toMatchObject({
      agentConnectionRequired: true,
      provider: "hubspot",
      reason: "connect",
      appId: "analytics",
    });
  });

  it("wraps provider transport failures with a sanitized request target", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const err = new TypeError("fetch failed") as TypeError & {
      cause?: { code: string; message: string };
    };
    err.cause = {
      code: "ECONNRESET",
      message: "socket closed while using hubspot-token",
    };
    vi.spyOn(globalThis, "fetch").mockRejectedValue(err);
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
      }),
    ).rejects.toThrow(
      /Provider API request failed \(ECONNRESET\): GET api\.hubapi\.com\/crm\/v3\/objects\/deals: socket closed while using \[redacted\]/,
    );
  });

  it("does not retry without the SSRF dispatcher when Node rejects it", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    createSsrfSafeDispatcher.mockResolvedValue({ dispatch: vi.fn() });
    const err = new TypeError("fetch failed") as TypeError & {
      cause?: { code: string; message: string };
    };
    err.cause = {
      code: "UND_ERR_INVALID_ARG",
      message: "invalid onRequestStart method",
    };
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockRejectedValueOnce(err).mockResolvedValueOnce(
      new Response(JSON.stringify({ results: [{ id: "deal-1" }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
      }),
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(createSsrfSafeDispatcher).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      dispatcher: expect.anything(),
    });
  });

  it("rejects an empty SSRF dispatcher before sending a provider request", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    createSsrfSafeDispatcher.mockResolvedValue(undefined);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
      }),
    ).rejects.toThrow("SSRF protection is unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows templates to override the OAuth provider for built-in provider APIs", async () => {
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "docs@example.com",
        displayName: "Docs Account",
        tokens: {
          access_token: "docs-access-token",
          expiry_date: Date.now() + 60_000,
        },
      },
    ]);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["google_drive"],
      getCredentialContext: () => credentialContext,
      oauthProviderOverrides: {
        google_drive: "google-docs",
      },
    });

    await runtime.executeRequest({
      provider: "google_drive",
      path: "/files",
    });

    expect(listOAuthAccountsByOwner).toHaveBeenCalledWith(
      "google-docs",
      credentialContext.userEmail,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://www.googleapis.com/drive/v3/files",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer docs-access-token",
        }),
      }),
    );
  });

  it("does not duplicate provider base path segments when callers include them", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "GONG_API_BASE" ? null : "gong-token",
    );
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["gong"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({
      provider: "gong",
      path: "/v2/users",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.gong.io/v2/users",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: expect.stringMatching(/^Basic /),
        }),
      }),
    );
  });

  it("allows a regional Gong API base URL and sends Basic Auth to it", async () => {
    resolveCredential.mockImplementation(async (key: string) => {
      if (key === "GONG_API_BASE") {
        return "https://us-88601.api.gong.io/v2";
      }
      return key === "GONG_ACCESS_KEY" || key === "GONG_ACCESS_SECRET"
        ? `${key.toLowerCase()}-test-value`
        : null;
    });
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "brain",
      providerIds: ["gong"],
      getCredentialContext: () => credentialContext,
    });

    await runtime.executeRequest({ provider: "gong", path: "/calls" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://us-88601.api.gong.io/v2/calls",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: expect.stringMatching(/^Basic /),
        }),
      }),
    );
  });

  it("keeps Gong Basic Auth on the configured tenant host", async () => {
    resolveCredential.mockImplementation(async (key: string) =>
      key === "GONG_API_BASE"
        ? "https://company-17.api.gong.io/v2"
        : "gong-test-value",
    );
    const fetchMock = vi.mocked(globalThis.fetch);
    const runtime = createProviderApiRuntime({
      appId: "brain",
      providerIds: ["gong"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "gong",
        path: "https://company-18.api.gong.io/v2/calls",
      }),
    ).rejects.toThrow(/configured provider host/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(resolveCredential.mock.calls.map(([key]) => key)).toEqual([
      "GONG_API_BASE",
    ]);
  });

  it.each([
    "https://attacker.example/v2",
    "https://nested.us-88601.api.gong.io/v2",
    "http://us-88601.api.gong.io/v2",
  ])(
    "rejects an unsafe Gong API base URL before sending Basic Auth: %s",
    async (baseUrl) => {
      resolveCredential.mockImplementation(async (key: string) => {
        if (key === "GONG_API_BASE") return baseUrl;
        return key === "GONG_ACCESS_KEY" || key === "GONG_ACCESS_SECRET"
          ? `${key.toLowerCase()}-test-value`
          : null;
      });
      const fetchMock = vi.mocked(globalThis.fetch);
      const runtime = createProviderApiRuntime({
        appId: "brain",
        providerIds: ["gong"],
        getCredentialContext: () => credentialContext,
      });

      await expect(
        runtime.executeRequest({ provider: "gong", path: "/calls" }),
      ).rejects.toThrow(/configured provider host/);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(resolveCredential.mock.calls.map(([key]) => key)).toEqual([
        "GONG_API_BASE",
      ]);
    },
  );

  it("extracts provider docs HTML into compact markdown content", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        `<!doctype html><html><head><title>HubSpot Docs</title></head>
        <body><main><h1>Deals API</h1><p>Use after for pagination.</p><a href="/docs/api/crm/deals">Deals</a></main></body></html>`,
        {
          status: 200,
          statusText: "OK",
          headers: { "content-type": "text/html; charset=utf-8" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.fetchDocs({
      provider: "hubspot",
      url: "https://developers.hubspot.com/docs/api/crm/deals",
    })) as any;

    expect(result.response).toMatchObject({
      status: 200,
      contentType: "text/html; charset=utf-8",
    });
    expect(result.response.text).toBeUndefined();
    expect(result.content.mode).toBe("markdown");
    expect(result.content.title).toBeTruthy();
    expect(result.content.content).toContain("Deals API");
    expect(result.content.links).toEqual([
      {
        text: "Deals",
        url: "https://developers.hubspot.com/docs/api/crm/deals",
      },
    ]);
  });

  it("returns provider docs matches without the full raw HTML body", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        `<!doctype html><html><body><main><p>GET /crm/v3/objects/deals lists deals.</p><p>POST /crm/v3/objects/deals creates deals.</p></main></body></html>`,
        {
          status: 200,
          statusText: "OK",
          headers: { "content-type": "text/html" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.fetchDocs({
      provider: "hubspot",
      url: "https://developers.hubspot.com/docs/api/crm/deals",
      responseMode: "matches",
      search: { regex: "\\b(GET|POST) /crm/v3/objects/deals\\b" },
    })) as any;

    expect(result.response.text).toBeUndefined();
    expect(result.content.mode).toBe("matches");
    expect(result.content.totalMatches).toBe(2);
    expect(result.content.matches[0].match).toBe("GET /crm/v3/objects/deals");
  });

  describe("docs redirects", () => {
    const docsRuntime = () =>
      createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
      });
    const redirect = (location: string | null, status = 308) =>
      new Response(null, {
        status,
        headers: location ? { location } : {},
      });
    const docsPage = () =>
      new Response(
        `<!doctype html><html><body><main><h1>Moved Deals API</h1><a href="pagination">Pagination</a></main></body></html>`,
        { status: 200, headers: { "content-type": "text/html" } },
      );

    it("stops reading at the byte cap and never reads a redirect body", async () => {
      // An endless body with no Content-Length: reading it to the end would
      // never finish, so the request only returns if the reader stops.
      const endless = (status: number, headers: Record<string, string>) => {
        const chunk = new TextEncoder().encode("x".repeat(600));
        const body = { pulls: 0, cancelled: false };
        const response = new Response(
          new ReadableStream(
            {
              pull(controller) {
                body.pulls++;
                controller.enqueue(chunk);
              },
              cancel() {
                body.cancelled = true;
              },
            },
            { highWaterMark: 0 },
          ),
          { status, headers },
        );
        return { response, body };
      };
      const hop = endless(308, { location: "/docs/moved" });
      const page = endless(200, { "content-type": "text/plain" });
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(hop.response)
        .mockResolvedValueOnce(page.response);

      const result = (await docsRuntime().fetchDocs({
        provider: "hubspot",
        url: "https://developers.hubspot.com/docs/old",
        maxBytes: 1_000,
        responseMode: "raw",
      })) as any;

      expect(hop.body).toEqual({ pulls: 0, cancelled: true });
      expect(page.body).toEqual({ pulls: 2, cancelled: true });
      expect(result.response).toMatchObject({
        truncated: true,
        size: 1_200,
        sizeIsLowerBound: true,
      });
      expect(result.response.text).toHaveLength(1_000);
    });

    it("follows a public redirect without credentials and reports the final URL", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(redirect("/docs/reference/api/crm/deals"))
        .mockResolvedValueOnce(
          redirect("https://docs.hubspot.example/reference/deals/", 301),
        )
        .mockResolvedValueOnce(docsPage());

      const result = (await docsRuntime().fetchDocs({
        provider: "hubspot",
        url: "https://developers.hubspot.com/docs/api/crm/deals",
      })) as any;

      expect(result.request).toEqual({
        url: "https://developers.hubspot.com/docs/api/crm/deals",
        finalUrl: "https://docs.hubspot.example/reference/deals/",
      });
      expect(result.response).toMatchObject({ status: 200, ok: true });
      expect(result.content.content).toContain("Moved Deals API");
      expect(result.content.links).toEqual([
        {
          text: "Pagination",
          url: "https://docs.hubspot.example/reference/deals/pagination",
        },
      ]);
      expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
        "https://developers.hubspot.com/docs/api/crm/deals",
        "https://developers.hubspot.com/docs/reference/api/crm/deals",
        "https://docs.hubspot.example/reference/deals/",
      ]);
      for (const [, init] of fetchMock.mock.calls) {
        expect(init?.redirect).toBe("manual");
        expect(init?.headers).toBeUndefined();
      }
      expect(vi.mocked(isBlockedExtensionUrlWithDns).mock.calls).toEqual([
        ["https://developers.hubspot.com/docs/api/crm/deals"],
        ["https://developers.hubspot.com/docs/reference/api/crm/deals"],
        ["https://docs.hubspot.example/reference/deals/"],
      ]);
    });

    it("blocks a redirect to a private address before fetching it", async () => {
      isBlockedExtensionUrlWithDns.mockImplementation(async (url: string) =>
        url.startsWith("http://127.0.0.1"),
      );
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(redirect("http://127.0.0.1:8080/admin", 302));

      await expect(
        docsRuntime().fetchDocs({
          provider: "hubspot",
          url: "https://developers.hubspot.com/docs/api/crm/deals",
        }),
      ).rejects.toMatchObject({
        errorCode: "provider_docs_redirect_blocked",
        message: expect.stringContaining("http://127.0.0.1:8080/admin"),
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("blocks a redirect to a non-http(s) URL", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        redirect("file:///etc/passwd", 302),
      );

      await expect(
        docsRuntime().fetchDocs({
          provider: "hubspot",
          url: "https://developers.hubspot.com/docs/api/crm/deals",
        }),
      ).rejects.toMatchObject({ errorCode: "provider_docs_redirect_blocked" });
    });

    it("fails after too many redirects", async () => {
      let hop = 0;
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async () => redirect(`/docs/hop-${++hop}`));

      await expect(
        docsRuntime().fetchDocs({
          provider: "hubspot",
          url: "https://developers.hubspot.com/docs/api/crm/deals",
        }),
      ).rejects.toMatchObject({
        errorCode: "provider_docs_redirect_too_many_redirects",
        details: expect.objectContaining({ redirects: 5 }),
      });
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });

    it("fails on a redirect loop", async () => {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(redirect("/docs/b"))
        .mockResolvedValueOnce(redirect("/docs/a#top"));

      await expect(
        docsRuntime().fetchDocs({
          provider: "hubspot",
          url: "https://developers.hubspot.com/docs/a",
        }),
      ).rejects.toMatchObject({
        errorCode: "provider_docs_redirect_loop",
        message: expect.stringContaining("loop"),
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("fails on a redirect without a Location", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(redirect(null));

      await expect(
        docsRuntime().fetchDocs({
          provider: "hubspot",
          url: "https://developers.hubspot.com/docs/api/crm/deals",
        }),
      ).rejects.toMatchObject({
        errorCode: "provider_docs_redirect_missing_location",
      });
    });

    it("does not follow redirects on credentialed provider requests", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          redirect("https://attacker.example/crm/v3/objects/deals"),
        );

      const result = (await docsRuntime().executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
      })) as any;

      expect(result.response).toMatchObject({ status: 308, ok: false });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("manual");
    });
  });

  it("deletes stale Google OAuth grants after permanent refresh failures", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "vault-google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "vault-google-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "docs@example.com",
        displayName: "Docs Account",
        tokens: {
          access_token: "expired-docs-access-token",
          refresh_token: "dead-refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: "invalid_grant" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
    );
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["google_drive"],
      getCredentialContext: () => credentialContext,
      oauthProviderOverrides: {
        google_drive: "google-docs",
      },
    });

    const error = await runtime
      .executeRequest({
        provider: "google_drive",
        path: "/files",
      })
      .catch((error: unknown) => error);

    expect(error).toMatchObject({
      message: expect.stringMatching(
        /Google OAuth refresh failed: invalid_grant/,
      ),
    });
    expect(error).not.toHaveProperty("retryable");

    expect(deleteOAuthTokens).toHaveBeenCalledWith(
      "google-docs",
      "docs@example.com",
    );
    expect(
      String(vi.mocked(globalThis.fetch).mock.calls[0]?.[1]?.body),
    ).toContain("client_id=vault-google-client-id");
    expect(saveOAuthTokens).not.toHaveBeenCalled();
  });

  it.each([408, 429, 503])(
    "marks Google OAuth refresh HTTP %i failures as retryable",
    async (status) => {
      resolveSecret.mockImplementation(async (key: string) =>
        key === "GOOGLE_CLIENT_ID"
          ? "vault-google-client-id"
          : key === "GOOGLE_CLIENT_SECRET"
            ? "vault-google-client-secret"
            : null,
      );
      listOAuthAccountsByOwner.mockResolvedValue([
        {
          accountId: "docs@example.com",
          displayName: "Docs Account",
          tokens: {
            access_token: "expired-docs-access-token",
            refresh_token: "refresh-token",
            expiry_date: Date.now() - 60_000,
          },
        },
      ]);
      resolveWorkspaceConnectionForApp.mockResolvedValue({
        available: true,
        connection: {
          id: "drive-connection-1",
          label: "Work Google",
          accountId: "docs@example.com",
          ownerEmail: "ada@example.com",
        },
        appAccess: { available: true },
        reason: "Available.",
      });
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("upstream unavailable", {
          status,
          statusText: "Upstream unavailable",
        }),
      );
      const runtime = createProviderApiRuntime({
        appId: "slides",
        providerIds: ["google_drive"],
        getCredentialContext: () => credentialContext,
        oauthProviderOverrides: {
          google_drive: "google-docs",
        },
      });

      await expect(
        runtime.resolveOAuthAccessToken({
          provider: "google_drive",
          connectionId: "drive-connection-1",
        }),
      ).rejects.toMatchObject({ status, retryable: true });
    },
  );

  it("marks Google OAuth refresh network failures as retryable", async () => {
    resolveSecret.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID"
        ? "vault-google-client-id"
        : key === "GOOGLE_CLIENT_SECRET"
          ? "vault-google-client-secret"
          : null,
    );
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "docs@example.com",
        displayName: "Docs Account",
        tokens: {
          access_token: "expired-docs-access-token",
          refresh_token: "refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        id: "drive-connection-1",
        label: "Work Google",
        accountId: "docs@example.com",
        ownerEmail: "ada@example.com",
      },
      appAccess: { available: true },
      reason: "Available.",
    });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("fetch failed"),
    );
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["google_drive"],
      getCredentialContext: () => credentialContext,
      oauthProviderOverrides: {
        google_drive: "google-docs",
      },
    });

    await expect(
      runtime.resolveOAuthAccessToken({
        provider: "google_drive",
        connectionId: "drive-connection-1",
      }),
    ).rejects.toMatchObject({ retryable: true });
  });

  it("tries legacy Google OAuth credentials before deleting grants after a client rotation", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "new-google-client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "new-google-client-secret");
    vi.stubEnv("GOOGLE_LEGACY_CLIENT_ID", "legacy-google-client-id");
    vi.stubEnv("GOOGLE_LEGACY_CLIENT_SECRET", "legacy-google-client-secret");
    listOAuthAccountsByOwner.mockResolvedValue([
      {
        accountId: "docs@example.com",
        displayName: "Docs Account",
        tokens: {
          access_token: "expired-docs-access-token",
          refresh_token: "old-client-refresh-token",
          expiry_date: Date.now() - 60_000,
        },
      },
    ]);
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "unauthorized_client" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "legacy-refreshed-access-token",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["google_drive"],
      getCredentialContext: () => credentialContext,
      oauthProviderOverrides: {
        google_drive: "google-docs",
      },
    });

    await runtime.executeRequest({
      provider: "google_drive",
      path: "/files",
    });

    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "client_id=new-google-client-id",
    );
    expect(String(fetchMock.mock.calls[1]?.[1]?.body)).toContain(
      "client_id=legacy-google-client-id",
    );
    expect(deleteOAuthTokens).not.toHaveBeenCalledWith(
      "google-docs",
      "docs@example.com",
    );
    expect(saveOAuthTokens).toHaveBeenCalledWith(
      "google-docs",
      "docs@example.com",
      expect.objectContaining({
        access_token: "legacy-refreshed-access-token",
      }),
      "ada@example.com",
    );
  });

  it("rejects paginated requests with both query and body cursor methods", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        fetchAllPages: {
          cursorPath: "paging.next.after",
          cursorParam: "after",
          cursorBodyPath: "after",
        },
      }),
    ).rejects.toThrow(/exactly one cursor method/);

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("keeps JSON content type headers on body-cursor pagination", async () => {
    resolveCredential.mockResolvedValue("pylon-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockReset()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "issue-1" }],
            pagination: { cursor: "page-2" },
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ id: "issue-2" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["pylon"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "pylon",
        method: "POST",
        path: "/issues/search",
        body: JSON.stringify({
          limit: 500,
          filter: { status: "open" },
        }),
        fetchAllPages: {
          cursorPath: "pagination.cursor",
          cursorBodyPath: "cursor",
          itemsPath: "data",
          maxPages: 2,
        },
      }),
    ).resolves.toMatchObject({
      items: [{ id: "issue-1" }, { id: "issue-2" }],
      pagesRead: 2,
    });

    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      headers: expect.objectContaining({ "Content-Type": "application/json" }),
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      limit: 500,
      filter: { status: "open" },
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      limit: 500,
      filter: { status: "open" },
      cursor: "page-2",
    });
  });

  it("treats an empty-string body as an empty body on body-cursor pagination", async () => {
    resolveCredential.mockResolvedValue("pylon-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockReset()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "issue-1" }],
            pagination: { cursor: "page-2" },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ id: "issue-2" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["pylon"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "pylon",
        method: "POST",
        path: "/issues/search",
        body: "",
        fetchAllPages: {
          cursorPath: "pagination.cursor",
          cursorBodyPath: "cursor",
          itemsPath: "data",
          maxPages: 2,
        },
      }),
    ).resolves.toMatchObject({ pagesRead: 2 });

    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      cursor: "page-2",
    });
  });

  it("reports a remaining cursor when fetchAllPages reaches its page budget", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [{ id: "deal-1" }],
          paging: { next: { after: "page-2" } },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        fetchAllPages: {
          cursorPath: "paging.next.after",
          cursorParam: "after",
          itemsPath: "results",
          maxPages: 1,
        },
      }),
    ).resolves.toMatchObject({
      items: [{ id: "deal-1" }],
      pagesRead: 1,
      totalItems: 1,
      truncated: true,
      nextCursor: "page-2",
    });
  });

  it("retries provider 429s through the shared quota governor", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "rate limited" }), {
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after": "0",
          },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [{ id: "deal-1" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const result = await runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
    });

    expect(result).toMatchObject({
      response: { status: 200, json: { results: [{ id: "deal-1" }] } },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tells the caller a truncated response is incomplete and how to recover", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ results: "x".repeat(5_000) }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const result = (await runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
      maxBytes: 1_000,
    })) as { response: { truncated: boolean }; guidance: string };

    expect(result.response.truncated).toBe(true);
    expect(result.guidance).toContain("This response is incomplete");
    expect(result.guidance).toContain("server-side filter");
    expect(result.guidance).not.toContain("Prefer this escape hatch");
  });

  it("refuses to save a truncated response to a file as complete", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      new Response("x".repeat(21 * 1024 * 1024), {
        status: 200,
        headers: { "content-type": "text/plain" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        saveToFile: "analysis/deals.txt",
      }),
    ).rejects.toThrow(/would persist an incomplete file/);
  });

  it("fails fetchAllPages loudly when a page is cut at the size limit", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ results: "x".repeat(5_000) }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        maxBytes: 1_000,
        fetchAllPages: {
          cursorPath: "paging.next.after",
          cursorParam: "after",
          itemsPath: "results",
          maxPages: 2,
        },
      }),
    ).rejects.toThrow(/cut at the response size limit/);
  });

  it("deduplicates identical concurrent GET provider requests", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    let resolveFetch: (response: Response) => void = () => {};
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const first = runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
      query: { limit: 10 },
    });
    const second = runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
      query: { limit: 10 },
    });
    resolveFetch(
      new Response(JSON.stringify({ results: [{ id: "deal-1" }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const [a, b] = await Promise.all([first, second]);

    expect(a).toMatchObject({
      response: { status: 200, json: { results: [{ id: "deal-1" }] } },
    });
    expect(b).toMatchObject({
      response: { status: 200, json: { results: [{ id: "deal-1" }] } },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns a structured cooldown result when Retry-After exceeds the wait budget", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: "daily limit" }), {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": "120",
        },
      }),
    );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    const first = (await runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
    })) as Record<string, any>;
    const second = (await runtime.executeRequest({
      provider: "hubspot",
      path: "/crm/v3/objects/deals",
    })) as Record<string, any>;

    expect(first.response).toMatchObject({
      status: 429,
      json: { error: "provider_quota_exhausted", provider: "hubspot" },
      quota: { exhausted: true, providerId: "hubspot" },
    });
    expect(second.response).toMatchObject({
      status: 429,
      json: { error: "provider_quota_exhausted", provider: "hubspot" },
      quota: { exhausted: true, providerId: "hubspot" },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stops paginated requests when a page returns an HTTP error", async () => {
    resolveCredential.mockResolvedValue("hubspot-token");
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ id: "deal-1" }],
            paging: { next: { after: "next-page" } },
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "provider failed" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        }),
      );
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["hubspot"],
      getCredentialContext: () => credentialContext,
    });

    await expect(
      runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        fetchAllPages: {
          cursorPath: "paging.next.after",
          cursorParam: "after",
          itemsPath: "results",
        },
      }),
    ).rejects.toThrow(/HTTP 500.*provider failed/);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("lists GitHub repository files through the provider credential resolver", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ default_branch: "main" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            tree: [
              {
                path: "packages/core/src/provider-api/index.ts",
                type: "blob",
                size: 42,
                sha: "file-sha",
                url: "https://api.github.com/blob/file-sha",
              },
              {
                path: "packages/core/src/provider-api",
                type: "tree",
                sha: "tree-sha",
              },
              {
                path: "README.md",
                type: "blob",
                size: 12,
                sha: "readme-sha",
              },
            ],
            truncated: false,
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      );
    const lookups: any[] = [];
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async (lookup) => {
        lookups.push(lookup);
        return {
          key: lookup.key,
          value: "github-token",
          source: "test",
          provider: lookup.provider,
        };
      },
    });

    const result = await runtime.listGitHubRepositoryFiles({
      owner: "BuilderIO",
      repo: "agent-native.git",
      path: "packages/core/src/provider-api",
      recursive: true,
      connectionId: "conn-github",
    });

    expect(result).toMatchObject({
      repository: { owner: "BuilderIO", repo: "agent-native" },
      ref: "main",
      recursive: true,
      totalCount: 1,
      truncated: false,
      entries: [
        {
          path: "packages/core/src/provider-api/index.ts",
          type: "file",
          sha: "file-sha",
        },
      ],
    });
    expect(lookups).toEqual([
      expect.objectContaining({
        appId: "headless",
        provider: "github",
        workspaceProvider: "github",
        key: "GITHUB_TOKEN",
        connectionId: "conn-github",
      }),
      expect.objectContaining({
        appId: "headless",
        provider: "github",
        workspaceProvider: "github",
        key: "GITHUB_TOKEN",
        connectionId: "conn-github",
      }),
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.github.com/repos/BuilderIO/agent-native/git/trees/main?recursive=1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer github-token",
          Accept: "application/vnd.github+json",
        }),
      }),
    );
  });

  it("reads and decodes GitHub repository file contents", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          type: "file",
          name: "README.md",
          path: "README.md",
          sha: "readme-sha",
          size: 8,
          encoding: "base64",
          content: Buffer.from("# Hello\n", "utf8").toString("base64"),
          url: "https://api.github.com/repos/o/r/contents/README.md",
          html_url: "https://github.com/o/r/blob/main/README.md",
          download_url: "https://raw.githubusercontent.com/o/r/main/README.md",
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key, provider }) => ({
        key,
        value: "github-token",
        source: "test",
        provider,
      }),
    });

    const result = await runtime.readGitHubRepositoryFile({
      owner: "o",
      repo: "r",
      path: "README.md",
      ref: "main",
    });

    expect(result).toMatchObject({
      path: "README.md",
      sha: "readme-sha",
      encoding: "base64",
      content: "# Hello\n",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/o/r/contents/README.md?ref=main",
      expect.anything(),
    );
  });

  it("writes GitHub repository files through the contents API", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          content: {
            name: "hello world.txt",
            path: "docs/hello world.txt",
            sha: "new-content-sha",
            url: "https://api.github.com/repos/o/r/contents/docs/hello%20world.txt",
            html_url:
              "https://github.com/o/r/blob/feature/docs/hello%20world.txt",
          },
          commit: {
            sha: "commit-sha",
            url: "https://api.github.com/repos/o/r/git/commits/commit-sha",
            html_url: "https://github.com/o/r/commit/commit-sha",
            message: "Update docs",
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key, provider }) => ({
        key,
        value: "github-token",
        source: "test",
        provider,
      }),
    });

    const result = await runtime.writeGitHubRepositoryFile({
      owner: "o",
      repo: "r",
      path: "docs/hello world.txt",
      content: "hello from provider api",
      message: "Update docs",
      branch: "feature",
      sha: "old-content-sha",
      committer: { name: "Ada", email: "ada@example.com" },
    });

    expect(result).toMatchObject({
      path: "docs/hello world.txt",
      content: { sha: "new-content-sha" },
      commit: { sha: "commit-sha", message: "Update docs" },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/o/r/contents/docs/hello%20world.txt",
      expect.objectContaining({ method: "PUT" }),
    );
    const body = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    ) as Record<string, unknown>;
    expect(body).toMatchObject({
      message: "Update docs",
      branch: "feature",
      sha: "old-content-sha",
      committer: { name: "Ada", email: "ada@example.com" },
    });
    expect(body.content).toBe(
      Buffer.from("hello from provider api", "utf8").toString("base64"),
    );
  });

  it("deletes GitHub repository files through the contents API", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          content: null,
          commit: {
            sha: "delete-commit-sha",
            url: "https://api.github.com/repos/o/r/git/commits/delete-commit-sha",
            html_url: "https://github.com/o/r/commit/delete-commit-sha",
            message: "Delete docs",
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const runtime = createProviderApiRuntime({
      appId: "headless",
      providerIds: ["github"],
      getCredentialContext: () => credentialContext,
      resolveCredential: async ({ key, provider }) => ({
        key,
        value: "github-token",
        source: "test",
        provider,
      }),
    });

    const result = await runtime.deleteGitHubRepositoryFile({
      owner: "o",
      repo: "r",
      path: "docs/old.md",
      message: "Delete docs",
      branch: "feature",
      sha: "old-content-sha",
    });

    expect(result).toMatchObject({
      path: "docs/old.md",
      branch: "feature",
      commit: { sha: "delete-commit-sha", message: "Delete docs" },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/o/r/contents/docs/old.md",
      expect.objectContaining({ method: "DELETE" }),
    );
    const body = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    ) as Record<string, unknown>;
    expect(body).toMatchObject({
      message: "Delete docs",
      branch: "feature",
      sha: "old-content-sha",
    });
  });

  it("creates a reusable github-repo-files action with approval for writes and deletes", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(),
      searchGitHubRepositoryFiles: vi.fn(),
      readGitHubRepositoryFile: vi.fn().mockResolvedValue({ ok: true }),
      writeGitHubRepositoryFile: vi.fn(),
      deleteGitHubRepositoryFile: vi.fn(),
    };
    const action = createGitHubRepoFilesAction(runtime);
    const planEffect = action.planMode?.effect;
    expect(typeof planEffect).toBe("function");
    if (typeof planEffect !== "function") {
      throw new Error("Missing Plan-mode classifier");
    }
    expect(planEffect({ operation: "list", owner: "o", repo: "r" })).toBe(
      "read",
    );
    expect(planEffect({ operation: "search", owner: "o", repo: "r" })).toBe(
      "read",
    );
    expect(planEffect({ operation: "read", owner: "o", repo: "r" })).toBe(
      "read",
    );
    expect(planEffect({ operation: "write", owner: "o", repo: "r" })).toBe(
      "write",
    );
    expect(planEffect({ operation: "delete", owner: "o", repo: "r" })).toBe(
      "write",
    );
    expect(action.planMode?.allowedValues).toEqual({
      operation: ["list", "search", "read"],
    });

    expect(typeof action.needsApproval).toBe("function");
    await expect(
      Promise.resolve(
        (action.needsApproval as any)({
          operation: "write",
          owner: "o",
          repo: "r",
        }),
      ),
    ).resolves.toBe(true);
    await expect(
      Promise.resolve(
        (action.needsApproval as any)({
          operation: "delete",
          owner: "o",
          repo: "r",
        }),
      ),
    ).resolves.toBe(true);
    await expect(
      Promise.resolve(
        (action.needsApproval as any)({
          operation: "read",
          owner: "o",
          repo: "r",
        }),
      ),
    ).resolves.toBe(false);

    await action.run({
      operation: "read",
      owner: "o",
      repo: "r",
      path: "a.ts",
    });

    expect(runtime.readGitHubRepositoryFile).toHaveBeenCalledWith({
      owner: "o",
      repo: "r",
      path: "a.ts",
      ref: undefined,
      connectionId: undefined,
      timeoutMs: undefined,
      maxBytes: undefined,
    });

    await action.run({
      operation: "write",
      owner: "o",
      repo: "r",
      path: "a.ts",
      content: "export const value = 1;\n",
      message: "Update a.ts",
    });

    expect(runtime.writeGitHubRepositoryFile).toHaveBeenCalledWith({
      owner: "o",
      repo: "r",
      path: "a.ts",
      content: "export const value = 1;\n",
      message: "Update a.ts",
      branch: undefined,
      sha: undefined,
      overwriteExisting: true,
      committer: undefined,
      author: undefined,
      connectionId: undefined,
      timeoutMs: undefined,
      maxBytes: undefined,
    });
  });

  describe("provider response saves", () => {
    const runtime = (maxResponseBytes?: number) =>
      createProviderApiRuntime({
        appId: "test-app",
        maxResponseBytes,
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
        getCustomProviders: async () => [
          {
            id: "test-api",
            scope: "org",
            scopeId: "org-1",
            label: "Test API",
            baseUrl: "https://api.example.test",
            auth: { type: "none" },
            docsUrls: [],
            allowedHostSuffixes: [],
            defaultHeaders: {},
            notes: "",
            createdAt: 0,
            updatedAt: 0,
          },
        ],
      });

    it.each(
      ["hubspot", "test-api"].flatMap((provider) =>
        [false, true].flatMap((paginated) => [
          {
            provider,
            paginated,
            contentType: "application/zip",
            body: new TextEncoder().encode("private-binary-payload"),
          },
          {
            provider,
            paginated,
            contentType: "text/plain",
            body: new Uint8Array([112, 114, 105, 118, 97, 116, 101, 45, 255]),
          },
        ]),
      ),
    )(
      "records a cooldown for rejected $contentType 429 $provider saves (paginated: $paginated)",
      async ({ provider, paginated, contentType, body }) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockReset();
        fetchMock
          .mockResolvedValueOnce(
            new Response(body, {
              status: 429,
              headers: {
                "content-type": contentType,
                "retry-after": "120",
                "x-private-header": "private-header-secret",
              },
            }),
          )
          .mockResolvedValueOnce(
            new Response("{}", {
              headers: { "content-type": "application/json" },
            }),
          );
        const api = runtime();
        const request = { provider, path: "/records", auth: "none" as const };
        const result = createProviderApiRequestAction(api).run({
          ...request,
          saveToFile: "scratch/response.txt",
          ...(paginated
            ? { fetchAllPages: { cursorPath: "next", cursorParam: "cursor" } }
            : {}),
        });
        await expect(result).rejects.toThrow(/binary|UTF-8/i);
        const error = await result.catch((err: unknown) => err);
        expect(error).toMatchObject({
          name: "ActionContractError",
          statusCode: 429,
          errorCode: "provider_response_invalid",
          details: { retryAfterSeconds: 120 },
        });
        expect(String(error)).toMatch(/HTTP 429/i);
        expect(String(error)).toMatch(/retry after 120 seconds/i);
        expect(JSON.stringify(error)).not.toContain("private-");
        expect(String(error)).not.toContain("private-");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();

        const next = await api.executeRequest(request);
        expect(next).toMatchObject({
          response: {
            status: 429,
            quota: {
              exhausted: true,
              providerId: provider,
              reason: "cooldown",
            },
          },
        });
        expect(JSON.stringify(next)).not.toContain("private-");
        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it("records a binary 429 cooldown without waiting for the first body byte", async () => {
      let streamController:
        | ReadableStreamDefaultController<Uint8Array>
        | undefined;
      let finishCancel: () => void = () => {};
      const cancelFinished = new Promise<void>((resolve) => {
        finishCancel = resolve;
      });
      const cancel = vi.fn(() => cancelFinished);
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          streamController = controller;
        },
        cancel,
      });
      let fetched: () => void = () => {};
      const fetchStarted = new Promise<void>((resolve) => {
        fetched = resolve;
      });
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockImplementationOnce(async () => {
        fetched();
        return new Response(body, {
          status: 429,
          headers: {
            "content-type": "application/zip",
            "retry-after": "120",
            "x-private-header": "private-header-secret",
          },
        });
      });
      const api = runtime();
      const request = {
        provider: "hubspot",
        path: "/records",
        auth: "none" as const,
      };
      const result = createProviderApiRequestAction(api).run({
        ...request,
        saveToFile: "scratch/response.txt",
      });
      const settled = result.then(
        () => ({ kind: "resolved" as const }),
        (error: unknown) => ({ kind: "rejected" as const, error }),
      );
      await fetchStarted;
      const outcome = await Promise.race([
        settled,
        new Promise<{ kind: "stalled" }>((resolve) =>
          setImmediate(() => resolve({ kind: "stalled" })),
        ),
      ]);
      if (outcome.kind === "stalled" && !cancel.mock.calls.length) {
        streamController?.close();
      }
      finishCancel();
      if (outcome.kind === "stalled") await settled;
      expect(outcome.kind).toBe("rejected");
      if (outcome.kind !== "rejected") throw new Error("Expected a rejection");
      expect(outcome.error).toMatchObject({
        name: "ActionContractError",
        statusCode: 429,
        errorCode: "provider_response_invalid",
        details: { retryAfterSeconds: 120 },
      });
      expect(String(outcome.error)).not.toContain("private-");
      expect(JSON.stringify(outcome.error)).not.toContain("private-");
      expect(cancel).toHaveBeenCalledOnce();
      expect(writeWorkspaceFile).not.toHaveBeenCalled();

      const next = await api.executeRequest(request);
      expect(next).toMatchObject({
        response: {
          status: 429,
          quota: { exhausted: true, reason: "cooldown" },
        },
      });
      expect(JSON.stringify(next)).not.toContain("private-");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each(["text/plain", "application/zip"])(
      "retries a rejected %s 429 body and saves the subsequent valid response",
      async (contentType) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockReset();
        fetchMock
          .mockResolvedValueOnce(
            new Response(new Uint8Array([255]), {
              status: 429,
              headers: { "content-type": contentType, "retry-after": "0" },
            }),
          )
          .mockResolvedValueOnce(
            new Response("name,value\nexample,1\n", {
              headers: { "content-type": "text/csv" },
            }),
          );
        await expect(
          runtime().executeRequest({
            provider: "hubspot",
            path: "/records",
            auth: "none",
            saveToFile: "scratch/response.csv",
          }),
        ).resolves.toMatchObject({ savedToFile: true, ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(writeWorkspaceFile).toHaveBeenCalledWith(
          { scope: "org", scopeId: "org-1" },
          "scratch/response.csv",
          "name,value\nexample,1\n",
          "text/csv",
          { maxFileBytes: 20 * 1024 * 1024 },
        );
      },
    );

    it("rejects every concurrent save sharing an invalid 429 response", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(
        new Response("private-binary-payload", {
          status: 429,
          headers: { "content-type": "application/zip", "retry-after": "120" },
        }),
      );
      const api = runtime();
      const request = {
        provider: "hubspot",
        path: "/records",
        auth: "none" as const,
        saveToFile: "scratch/response.txt",
      };
      const results = await Promise.allSettled([
        api.executeRequest(request),
        api.executeRequest(request),
      ]);
      expect(results).toHaveLength(2);
      for (const result of results) {
        expect(result.status).toBe("rejected");
        if (result.status === "rejected") {
          expect(String(result.reason)).toMatch(/binary/i);
          expect(String(result.reason)).not.toContain("private-");
        }
      }
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(writeWorkspaceFile).not.toHaveBeenCalled();
    });

    it.each(["120", "private-header-secret"])(
      "safely reports invalid 429 bodies with the quota governor disabled (Retry-After: %s)",
      async (retryAfter) => {
        vi.stubEnv("AGENT_NATIVE_PROVIDER_API_QUOTA_GOVERNOR", "0");
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response("private-binary-payload", {
            status: 429,
            headers: {
              "content-type": "application/zip",
              "retry-after": retryAfter,
              "x-private-header": "private-header-secret",
            },
          }),
        );
        const result = createProviderApiRequestAction(runtime()).run({
          provider: "hubspot",
          path: "/records",
          query: { token: "private-query-secret" },
          auth: "none",
          saveToFile: "scratch/response.txt",
        });
        await expect(result).rejects.toThrow(/binary/i);
        const error = await result.catch((err: unknown) => err);
        expect(error).toMatchObject({
          name: "ActionContractError",
          statusCode: 429,
          errorCode: "provider_response_invalid",
          ...(retryAfter === "120"
            ? { details: { retryAfterSeconds: 120 } }
            : {}),
        });
        expect(String(error)).toMatch(/HTTP 429/i);
        if (retryAfter === "120") {
          expect(String(error)).toMatch(/retry after 120 seconds/i);
        } else {
          expect(error).not.toHaveProperty("details.retryAfterSeconds");
        }
        expect(String(error)).not.toContain("private-");
        expect(JSON.stringify(error)).not.toContain("private-");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(
      ["hubspot", "test-api"].flatMap((provider) => [
        { provider, method: "HEAD" as const, body: null, length: "999999999" },
        { provider, method: "GET" as const, body: null, length: "0" },
        { provider, method: "GET" as const, body: "", length: "999999999" },
      ]),
    )(
      "saves empty $method $provider responses with a binary content type",
      async ({ provider, method, body, length }) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockResolvedValueOnce(
          new Response(body, {
            headers: {
              "content-type": "application/zip",
              "content-length": length,
            },
          }),
        );
        await expect(
          createProviderApiRequestAction(runtime()).run({
            provider,
            method,
            path: "/records",
            auth: "none",
            saveToFile: "scratch/response.txt",
          }),
        ).resolves.toMatchObject({ savedToFile: true, ok: true, bytes: 0 });
        expect(fetchMock).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ method }),
        );
        expect(writeWorkspaceFile).toHaveBeenCalledWith(
          { scope: "org", scopeId: "org-1" },
          "scratch/response.txt",
          "",
          "application/zip",
          { maxFileBytes: 20 * 1024 * 1024 },
        );
      },
    );

    it.each(
      ["hubspot", "test-api"].flatMap((provider) => [
        {
          provider,
          contentType: "Application/Zip; charset=utf-8",
          body: new TextEncoder().encode("private-binary-payload"),
        },
        {
          provider,
          contentType: "application/octet-stream",
          body: new TextEncoder().encode("private-binary-payload"),
        },
        {
          provider,
          contentType: "application/zip",
          body: new TextEncoder().encode("private-binary-payload"),
          contentLength: "0",
        },
        {
          provider,
          contentType: "text/plain",
          body: new Uint8Array([112, 114, 105, 118, 97, 116, 101, 45, 255]),
        },
        {
          provider,
          contentType: "application/json",
          body: new TextEncoder().encode("private-binary-payload\u0000"),
        },
        {
          provider,
          contentType: "application/vnd.ms-excel",
          body: new TextEncoder().encode("private-binary-payload\u0000"),
        },
        {
          provider,
          contentType: "",
          body: new Uint8Array([112, 114, 105, 118, 97, 116, 101, 45, 255]),
        },
      ]),
    )(
      "rejects binary $provider responses declared $contentType without saving or exposing their body",
      async ({ provider, contentType, body, contentLength }) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(body, {
            headers: {
              "content-type": contentType,
              ...(contentLength === undefined
                ? {}
                : { "content-length": contentLength }),
            },
          }),
        );
        const action = createProviderApiRequestAction(runtime());
        const result = action.run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
        });
        await expect(result).rejects.toThrow(/binary|UTF-8|NUL/i);
        const error = await result.catch((err: unknown) => err);
        expect(String(error)).toContain(
          contentType ? contentType.split(";")[0].toLowerCase() : "unknown",
        );
        expect(String(error)).not.toContain("private-binary-payload");
        expect(String(error)).not.toContain("private-");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(
      ["hubspot", "test-api"].flatMap((provider) =>
        [200, 500].flatMap((status) => [
          {
            provider,
            status,
            contentType: "application/zip",
            body: new TextEncoder().encode("private-binary-payload"),
          },
          {
            provider,
            status,
            contentType: "text/plain",
            body: new Uint8Array([112, 114, 105, 118, 97, 116, 101, 45, 255]),
          },
          {
            provider,
            status,
            contentType: "application/json",
            body: new TextEncoder().encode("private-binary-payload\u0000"),
          },
          {
            provider,
            status,
            contentType: "text/plain",
            body: new TextEncoder().encode("private-binary-payload\u0001"),
          },
        ]),
      ),
    )(
      "rejects binary paginated $provider saves before exposing page bodies (HTTP $status, $contentType)",
      async ({ provider, status, contentType, body }) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockReset();
        fetchMock.mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [{ id: "first" }],
              next: "second",
            }),
            { headers: { "content-type": "application/json" } },
          ),
        );
        fetchMock.mockResolvedValueOnce(
          new Response(body, {
            status,
            headers: { "content-type": contentType },
          }),
        );
        const action = createProviderApiRequestAction(runtime());
        const result = action.run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
          fetchAllPages: { cursorPath: "next", cursorParam: "cursor" },
        });
        await expect(result).rejects.toThrow(/binary|UTF-8|NUL|control/i);
        const error = await result.catch((err: unknown) => err);
        expect(String(error)).not.toContain("private-");
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(
      ["hubspot", "test-api"].flatMap((provider) =>
        [false, true].flatMap((paginated) => [
          {
            provider,
            paginated,
            contentType: "application/zip",
            body: new TextEncoder().encode("private-binary-payload"),
          },
          {
            provider,
            paginated,
            contentType: "text/plain",
            body: new Uint8Array([112, 114, 105, 118, 97, 116, 101, 45, 255]),
          },
        ]),
      ),
    )(
      "preserves HTTP 500 for invalid $contentType $provider saves (paginated: $paginated)",
      async ({ provider, paginated, contentType, body }) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(body, {
            status: 500,
            headers: {
              "content-type": contentType,
              "x-private-header": "private-header-secret",
            },
          }),
        );
        const result = createProviderApiRequestAction(runtime()).run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
          ...(paginated
            ? { fetchAllPages: { cursorPath: "next", cursorParam: "cursor" } }
            : {}),
        });
        await expect(result).rejects.toMatchObject({
          name: "ActionContractError",
          statusCode: 500,
          errorCode: "provider_response_invalid",
        });
        const error = await result.catch((err: unknown) => err);
        expect(String(error)).toMatch(/HTTP 500/);
        expect(String(error)).not.toContain("private-");
        expect(JSON.stringify(error)).not.toContain("private-");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(
      ["hubspot", "test-api"].flatMap((provider) =>
        [false, true].flatMap((paginated) =>
          [302, 307, 404].map((status) => ({ provider, paginated, status })),
        ),
      ),
    )(
      "reports invalid HTTP $status $provider saves as errors (paginated: $paginated)",
      async ({ provider, paginated, status }) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response("private-binary-payload", {
            status,
            headers: {
              "content-type": "application/zip",
              location: "https://example.test/private-location",
              "x-private-header": "private-header-secret",
            },
          }),
        );
        const result = createProviderApiRequestAction(runtime()).run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
          ...(paginated
            ? { fetchAllPages: { cursorPath: "next", cursorParam: "cursor" } }
            : {}),
        });
        await expect(result).rejects.toMatchObject({
          name: "ActionContractError",
          statusCode: status < 400 ? 502 : status,
          errorCode: "provider_response_invalid",
          message: expect.stringContaining(`HTTP ${status}`),
        });
        const error = await result.catch((err: unknown) => err);
        expect(String(error)).not.toContain("private-");
        expect(JSON.stringify(error)).not.toContain("private-");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(["hubspot", "test-api"])(
      "preserves text HTTP errors in a paginated %s save",
      async (provider) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(JSON.stringify({ message: "provider failed" }), {
            status: 500,
            headers: { "content-type": "application/json" },
          }),
        );
        await expect(
          createProviderApiRequestAction(runtime()).run({
            provider,
            path: "/records",
            auth: "none",
            saveToFile: "scratch/response.txt",
            fetchAllPages: { cursorPath: "next", cursorParam: "cursor" },
          }),
        ).rejects.toThrow(/HTTP 500.*provider failed/);
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(["hubspot", "test-api"])(
      "rejects valid UTF-8 binary controls in a single %s response save",
      async (provider) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(
            new TextEncoder().encode("private-binary-payload\u0001"),
            { headers: { "content-type": "text/plain" } },
          ),
        );
        await expect(
          createProviderApiRequestAction(runtime()).run({
            provider,
            path: "/records",
            auth: "none",
            saveToFile: "scratch/response.txt",
          }),
        ).rejects.toThrow(/binary control/i);
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(["hubspot", "test-api"])(
      "does not expose a truncated binary HTTP error in a paginated %s save",
      async (provider) => {
        const body = new Uint8Array(20 * 1024 * 1024 + 1).fill(120);
        body.set(new TextEncoder().encode("private-binary-payload\u0000"));
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(body, {
            status: 500,
            headers: { "content-type": "text/plain" },
          }),
        );
        const result = createProviderApiRequestAction(runtime()).run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
          fetchAllPages: { cursorPath: "next", cursorParam: "cursor" },
        });
        await expect(result).rejects.toThrow(/HTTP 500/);
        const error = await result.catch((err: unknown) => err);
        expect(String(error)).not.toContain("private-binary-payload");
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each(["hubspot", "test-api"])(
      "saves valid paginated %s JSON, including escaped control characters",
      async (provider) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockReset();
        fetchMock.mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [{ message: "café\u0001" }],
              next: "second",
            }),
            { headers: { "content-type": "application/json" } },
          ),
        );
        fetchMock.mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [{ message: "second" }],
            }),
            { headers: { "content-type": "application/json" } },
          ),
        );
        const action = createProviderApiRequestAction(runtime());
        await expect(
          action.run({
            provider,
            path: "/records",
            auth: "none",
            saveToFile: "scratch/response.json",
            fetchAllPages: {
              cursorPath: "next",
              cursorParam: "cursor",
              itemsPath: "results",
            },
          }),
        ).resolves.toMatchObject({
          savedToFile: true,
          pagesRead: 2,
          totalItems: 2,
        });
        expect(writeWorkspaceFile).toHaveBeenCalledWith(
          { scope: "org", scopeId: "org-1" },
          "scratch/response.json",
          JSON.stringify(
            [{ message: "café\u0001" }, { message: "second" }],
            null,
            2,
          ),
          "application/json",
          { maxFileBytes: 20 * 1024 * 1024 },
        );
      },
    );

    it.each(["hubspot", "test-api"])(
      "keeps concurrent paginated %s inline reads independent of save validation",
      async (provider) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockImplementation(
          async () =>
            new Response("private-binary-payload", {
              headers: { "content-type": "application/zip" },
            }),
        );
        const api = runtime(20 * 1024 * 1024);
        const request = {
          provider,
          path: "/records",
          auth: "none" as const,
          fetchAllPages: { cursorPath: "next", cursorParam: "cursor" },
        };
        const [saved, inline] = await Promise.allSettled([
          api.executeRequest({
            ...request,
            saveToFile: "scratch/response.txt",
          }),
          api.executeRequest({ ...request, maxBytes: 20 * 1024 * 1024 }),
        ]);
        expect(saved.status).toBe("rejected");
        expect(inline).toMatchObject({
          status: "fulfilled",
          value: { items: ["private-binary-payload"] },
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );

    it.each([
      [
        "hubspot",
        "application/json; charset=utf-8",
        '{"message":"hello"}',
        '{"message":"hello"}',
        "application/json",
      ],
      [
        "test-api",
        "text/plain; charset=utf-8",
        "Hello, café",
        "Hello, café",
        "text/plain",
      ],
      [
        "hubspot",
        "application/vnd.example+json",
        '{"message":"hello"}',
        '{"message":"hello"}',
        "application/vnd.example+json",
      ],
      ["test-api", "image/svg+xml", "<svg/>", "<svg/>", "image/svg+xml"],
      [
        "hubspot",
        "application/vnd.ms-excel; charset=utf-8",
        "name,value\r\ncafé,1\r\n",
        "name,value\r\ncafé,1\r\n",
        "application/vnd.ms-excel",
      ],
    ])(
      "saves valid %s text responses",
      async (provider, contentType, body, expected, mimeType) => {
        vi.mocked(globalThis.fetch).mockResolvedValueOnce(
          new Response(body, { headers: { "content-type": contentType } }),
        );
        const action = createProviderApiRequestAction(runtime());
        const result = await action.run({
          provider,
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
        });
        expect(result).toMatchObject({
          savedToFile: true,
          contentType: mimeType,
          ok: true,
        });
        expect(writeWorkspaceFile).toHaveBeenCalledWith(
          { scope: "org", scopeId: "org-1" },
          "scratch/response.txt",
          expected,
          mimeType,
          { maxFileBytes: 20 * 1024 * 1024 },
        );
      },
    );
    it("stops an unbounded save stream at the byte cap without writing", async () => {
      const cancel = vi.fn();
      let chunks = 0;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          chunks++;
          controller.enqueue(new Uint8Array(1024 * 1024).fill(120));
        },
        cancel,
      });
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        new Response(stream, { headers: { "content-type": "text/plain" } }),
      );
      const action = createProviderApiRequestAction(runtime());
      await expect(
        action.run({
          provider: "hubspot",
          path: "/records",
          auth: "none",
          saveToFile: "scratch/response.txt",
        }),
      ).rejects.toThrow(/would persist an incomplete file/);
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(chunks).toBeLessThanOrEqual(22);
      expect(writeWorkspaceFile).not.toHaveBeenCalled();
    });

    it.each(["hubspot", "test-api"])(
      "keeps concurrent %s inline reads independent of save validation",
      async (provider) => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockImplementation(
          async () =>
            new Response("private-binary-payload", {
              headers: { "content-type": "application/zip" },
            }),
        );
        const api = runtime(20 * 1024 * 1024);
        const action = createProviderApiRequestAction(api);
        const request = { provider, path: "/records", auth: "none" as const };
        const [saved, inline] = await Promise.allSettled([
          action.run({ ...request, saveToFile: "scratch/response.txt" }),
          api.executeRequest({ ...request, maxBytes: 20 * 1024 * 1024 }),
        ]);
        expect(saved.status).toBe("rejected");
        if (inline.status === "rejected") throw inline.reason;
        expect(inline).toMatchObject({
          status: "fulfilled",
          value: {
            response: { text: "private-binary-payload", truncated: false },
          },
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(writeWorkspaceFile).not.toHaveBeenCalled();
      },
    );
  });

  describe("provider response byte caps", () => {
    const streamedResponse = (bytes: number) => {
      const chunk = new TextEncoder().encode("x".repeat(64 * 1024));
      let sent = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent >= bytes) {
            controller.close();
            return;
          }
          const remaining = bytes - sent;
          sent += Math.min(chunk.byteLength, remaining);
          controller.enqueue(
            remaining >= chunk.byteLength
              ? chunk
              : chunk.subarray(0, remaining),
          );
        },
      });
      return new Response(body, {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    };

    it.each([
      ["built-in", false],
      ["built-in", true],
      ["custom", false],
      ["custom", true],
    ])(
      "saves a complete streamed 5 MiB %s response (content length: %s)",
      async (kind, withLength) => {
        resolveCredential.mockResolvedValue("test-token");
        const bytes = 5 * 1024 * 1024;
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock.mockReset();
        fetchMock.mockImplementation(async () => {
          const response = streamedResponse(bytes);
          if (withLength) response.headers.set("content-length", String(bytes));
          return response;
        });
        const runtime = createProviderApiRuntime({
          appId: "test-app",
          providerIds: ["hubspot"],
          getCredentialContext: () => credentialContext,
          getCustomProviders: async () => [
            {
              id: "test-api",
              scope: "org",
              scopeId: "org-1",
              label: "Test API",
              baseUrl: "https://api.example.test",
              auth: { type: "bearer", credentialKey: "TEST_TOKEN" },
              docsUrls: [],
              allowedHostSuffixes: [],
              defaultHeaders: {},
              notes: "",
              createdAt: 0,
              updatedAt: 0,
            },
          ],
        });

        const request = {
          provider: kind === "built-in" ? "hubspot" : "test-api",
          path: "/records",
          auth: "none" as const,
        };
        const [result, inline] = await Promise.all([
          runtime.executeRequest({
            ...request,
            saveToFile: "scratch/response.txt",
          }),
          runtime.executeRequest({ ...request, maxBytes: 8 * 1024 * 1024 }),
        ]);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(inline).toMatchObject({ response: { truncated: true } });
        expect(result).toMatchObject({ savedToFile: true, bytes });
        expect(writeWorkspaceFile).toHaveBeenCalledWith(
          { scope: "org", scopeId: "org-1" },
          "scratch/response.txt",
          "x".repeat(bytes),
          "text/plain",
          { maxFileBytes: 20 * 1024 * 1024 },
        );
      },
    );

    it("keeps the existing per-request ceiling when no runtime cap is opted in", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(streamedResponse(5 * 1024 * 1024));
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
      });

      const result = (await runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        maxBytes: 8 * 1024 * 1024,
      })) as {
        response: {
          truncated: boolean;
          sizeIsLowerBound?: true;
          text?: string;
        };
      };

      expect(result.response.truncated).toBe(true);
      expect(result.response.sizeIsLowerBound).toBe(true);
      expect(result.response.text).toHaveLength(4 * 1024 * 1024);
    });

    it("reads a response above the default ceiling when the runtime opts in", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(streamedResponse(5 * 1024 * 1024));
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
        maxResponseBytes: 32 * 1024 * 1024,
      });

      const result = (await runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        maxBytes: 8 * 1024 * 1024,
      })) as { response: { truncated: boolean; text?: string } };

      expect(result.response.truncated).toBe(false);
      expect(result.response.text).toHaveLength(5 * 1024 * 1024);
    });

    it("caps the opt-in ceiling at the hard maximum even when the runtime asks for more", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(
        new Response("ignored", {
          status: 200,
          headers: {
            "content-type": "text/plain",
            "content-length": String(64 * 1024 * 1024),
          },
        }),
      );
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
        maxResponseBytes: 64 * 1024 * 1024,
      });

      const result = (await runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        maxBytes: 64 * 1024 * 1024,
      })) as { response: { truncated: boolean; text?: string } };

      expect(result.response.truncated).toBe(true);
      expect(result.response.text).toContain(`max ${36 * 1024 * 1024}`);
    });

    it("applies the runtime byte cap to each paginated page", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ results: ["x".repeat(5 * 1024 * 1024)] }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
        maxResponseBytes: 32 * 1024 * 1024,
      });

      const result = await runtime.executeRequest({
        provider: "hubspot",
        path: "/crm/v3/objects/deals",
        maxBytes: 8 * 1024 * 1024,
        fetchAllPages: {
          cursorPath: "paging.next.after",
          cursorParam: "after",
          itemsPath: "results",
          maxPages: 1,
        },
      });

      expect(result).toMatchObject({
        pagesRead: 1,
        totalItems: 1,
        truncated: false,
      });
    });

    it("applies the runtime byte cap to a custom provider response", async () => {
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(streamedResponse(5 * 1024 * 1024));
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["grafana"],
        getCredentialContext: () => credentialContext,
        maxResponseBytes: 32 * 1024 * 1024,
        getCustomProviders: async () => [
          {
            id: "partner-api",
            scope: "org",
            scopeId: "org-1",
            label: "Partner API",
            baseUrl: "https://partner-api.example.test",
            auth: { type: "bearer", credentialKey: "PARTNER_TOKEN" },
            docsUrls: [],
            allowedHostSuffixes: [],
            defaultHeaders: {},
            notes: "",
            createdAt: 0,
            updatedAt: 0,
            addressApproved: true,
          },
        ],
        resolveCredential: async ({ key }) => ({
          key,
          value: "partner-token",
          source: "app_local",
          provider: "partner-api",
          scope: "org",
          scopeId: "org-1",
        }),
      });

      const result = (await runtime.executeRequest({
        provider: "partner-api",
        path: "/records",
        maxBytes: 8 * 1024 * 1024,
      })) as { response: { truncated: boolean; text?: string } };

      expect(result.response.truncated).toBe(false);
      expect(result.response.text).toHaveLength(5 * 1024 * 1024);
    });

    it("does not coalesce concurrent identical reads with different byte caps", async () => {
      resolveCredential.mockResolvedValue("hubspot-token");
      const fetchMock = vi.mocked(globalThis.fetch);
      fetchMock.mockReset();
      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ results: [{ id: "deal-1" }] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      );
      const runtime = createProviderApiRuntime({
        appId: "analytics",
        providerIds: ["hubspot"],
        getCredentialContext: () => credentialContext,
      });

      const [first, second] = await Promise.all([
        runtime.executeRequest({
          provider: "hubspot",
          path: "/crm/v3/objects/deals",
          maxBytes: 1_000,
        }),
        runtime.executeRequest({
          provider: "hubspot",
          path: "/crm/v3/objects/deals",
          maxBytes: 2_000,
        }),
      ]);

      expect(first).toMatchObject({ response: { status: 200 } });
      expect(second).toMatchObject({ response: { status: 200 } });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
