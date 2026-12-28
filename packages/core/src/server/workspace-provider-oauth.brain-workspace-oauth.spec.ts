import { mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getOrgContext: vi.fn(),
  resolveSecret: vi.fn(),
  saveOAuthTokens: vi.fn(),
  listWorkspaceConnections: vi.fn(),
  getWorkspaceConnectionGrant: vi.fn(),
  upsertWorkspaceConnection: vi.fn(),
  upsertWorkspaceConnectionGrant: vi.fn(),
}));

vi.mock("./auth.js", async (original) => ({
  ...(await original<typeof import("./auth.js")>()),
  getSession: mocks.getSession,
}));
vi.mock("../org/context.js", async (original) => ({
  ...(await original<typeof import("../org/context.js")>()),
  getOrgContext: mocks.getOrgContext,
}));
vi.mock("./credential-provider.js", async (original) => ({
  ...(await original<typeof import("./credential-provider.js")>()),
  resolveSecret: mocks.resolveSecret,
}));
vi.mock("../oauth-tokens/store.js", async (original) => ({
  ...(await original<typeof import("../oauth-tokens/store.js")>()),
  saveOAuthTokens: mocks.saveOAuthTokens,
  setOAuthDisplayName: vi.fn(),
}));
vi.mock("../workspace-connections/store.js", async (original) => ({
  ...(await original<typeof import("../workspace-connections/store.js")>()),
  listWorkspaceConnections: mocks.listWorkspaceConnections,
  getWorkspaceConnectionGrant: mocks.getWorkspaceConnectionGrant,
  upsertWorkspaceConnection: mocks.upsertWorkspaceConnection,
  upsertWorkspaceConnectionGrant: mocks.upsertWorkspaceConnectionGrant,
}));

import { getWorkspaceConnectionProvider } from "../connections/catalog.js";
import { encryptSecretValue } from "../secrets/crypto.js";
import { encodeOAuthState } from "./google-oauth.js";
import {
  buildWorkspaceProviderAuthorizationUrl,
  handleWorkspaceProviderOAuthCallback,
  handleWorkspaceProviderOAuthStart,
  scopedOAuthAccountId,
  workspaceProviderOAuthPath,
  type WorkspaceProviderOAuthFlow,
} from "./workspace-provider-oauth.js";

const email = "qa-fleet@builder.io";
const otherEmail = "second-qa@example.test";
const orgId = "qa-workspace";
const appId = "brain-2";
const slackScopes = ["channels:read", "channels:history"];
const zoomScopes = [
  "user:read:user",
  "user:read:email",
  "meeting:read:list_meetings",
  "meeting:read:meeting",
  "meeting:update:meeting",
  "cloud_recording:read:list_user_recordings",
  "cloud_recording:read:list_recording_files",
  "cloud_recording:read:meeting_transcript",
];
const fixture = {
  access_token: "synthetic-access",
  refresh_token: "synthetic-refresh",
  expires_in: 3600,
};
const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-oauth-cookie-test-secret");
  vi.stubGlobal("fetch", fetchMock);
  mocks.getSession.mockResolvedValue({ email });
  mocks.getOrgContext.mockResolvedValue({ email, orgId, role: "member" });
  mocks.resolveSecret.mockResolvedValue("synthetic-client-config");
  mocks.listWorkspaceConnections.mockResolvedValue([]);
  mocks.getWorkspaceConnectionGrant.mockResolvedValue(null);
  mocks.upsertWorkspaceConnection.mockResolvedValue({
    id: "fixture-connection",
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function callbackEvent(
  provider: "slack" | "zoom",
  overrides: Partial<WorkspaceProviderOAuthFlow> = {},
) {
  const flow: WorkspaceProviderOAuthFlow = {
    provider,
    owner: email,
    orgId,
    appId,
    scope: "user",
    flowId: "fixture-flow",
    verifier: "fixture-verifier",
    redirectUri: `https://example.test${workspaceProviderOAuthPath(provider, "callback")}`,
    expiresAt: Date.now() + 60_000,
    ...overrides,
  };
  const url = new URL(flow.redirectUri);
  url.searchParams.set("code", "fixture-code");
  url.searchParams.set(
    "state",
    encodeOAuthState({
      redirectUri: flow.redirectUri,
      owner: flow.owner,
      orgId: flow.orgId,
      app: flow.appId,
      scope: flow.scope,
      flowId: flow.flowId,
    }),
  );
  const cookie = encodeURIComponent(encryptSecretValue(JSON.stringify(flow)));
  return mockEvent(
    new Request(url, {
      headers: {
        cookie: `an_workspace_oauth_${provider}_${flow.flowId}=${cookie}`,
      },
    }),
  );
}

function slackGrant(scopes = slackScopes) {
  return {
    ok: true,
    access_token: "synthetic-bot-access",
    team: { id: "T_FIXTURE", name: "Fixture workspace" },
    authed_user: {
      ...fixture,
      id: "U_FIXTURE",
      token_type: "user",
      scope: scopes.join(","),
    },
  };
}

describe("workspace OAuth consent", () => {
  it.each(["slack", "zoom"] as const)(
    "reports absent %s client configuration and rejects shared consent",
    async (provider) => {
      mocks.resolveSecret.mockResolvedValue(null);
      for (const [scope, status] of [
        ["user", 503],
        ["organization", 403],
        ["app", 403],
      ] as const) {
        const event = mockEvent(
          new Request(
            `https://example.test${workspaceProviderOAuthPath(provider, "start")}?appId=${appId}&scope=${scope}`,
          ),
        );
        await handleWorkspaceProviderOAuthStart(event, provider);
        expect(event.res.status).toBe(status);
      }
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("requests a Slack user grant and Zoom separates required and optional scopes", () => {
    const input = {
      clientId: "fixture",
      redirectUri: "https://example.test/callback",
      state: "fixture",
      challenge: "fixture",
    };
    const slackProvider = getWorkspaceConnectionProvider("slack");
    const zoomProvider = getWorkspaceConnectionProvider("zoom");
    if (!slackProvider || !zoomProvider)
      throw new Error("Workspace OAuth catalog entries are missing.");
    const slack = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        ...input,
        provider: slackProvider,
        optionalScopes: ["search:read.public"],
      }),
    );
    expect(slack.searchParams.get("user_scope")).toBe(
      [...slackScopes, "search:read.public"].join(","),
    );
    expect(slack.searchParams.has("scope")).toBe(false);
    const defaultZoom = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        ...input,
        provider: zoomProvider,
      }),
    );
    expect(defaultZoom.searchParams.get("scope")).toBe(zoomScopes.join(" "));
    const zoom = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        ...input,
        provider: zoomProvider,
        requestedScopes: [zoomScopes[1]],
        optionalScopes: [zoomScopes[2]],
      }),
    );
    expect(zoom.searchParams.get("scope")).toBe(
      zoomScopes.slice(0, 2).join(" "),
    );
    expect(zoom.searchParams.get("optional_scope")).toBe(zoomScopes[2]);
  });

  it.each([
    { allowedApps: [], explicitGrant: false },
    { allowedApps: [appId], explicitGrant: false },
    { allowedApps: ["mail"], explicitGrant: true },
  ])(
    "reuses the Slack connection and preserves an app's existing access (%j)",
    async ({ allowedApps, explicitGrant }) => {
      const accountId = scopedOAuthAccountId(
        "slack",
        email,
        JSON.stringify([orgId, JSON.stringify(["T_FIXTURE", "U_FIXTURE"])]),
      );
      mocks.listWorkspaceConnections.mockResolvedValue([
        {
          id: "fixture-connection",
          accountId,
          allowedApps,
          allowedUsers: [email],
          scopes: slackScopes,
        },
      ]);
      if (explicitGrant) {
        mocks.getWorkspaceConnectionGrant.mockResolvedValue({
          id: "fixture-grant",
          appId,
          connectionId: "fixture-connection",
          config: { fixturePolicy: true },
          credentialRefs: [],
        });
      }
      fetchMock.mockResolvedValueOnce(Response.json(slackGrant()));
      const result = await handleWorkspaceProviderOAuthCallback(
        callbackEvent("slack", { requestedScopes: slackScopes }),
        "slack",
      );
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get("location")).toContain(
        "connected=slack",
      );
      const saved = mocks.saveOAuthTokens.mock.calls[0]?.[2];
      expect(saved).toMatchObject({
        access_token: fixture.access_token,
        personalProviderOAuth: true,
      });
      expect(saved.access_token).not.toBe(slackGrant().access_token);
      expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "fixture-connection",
          accountId,
          allowedApps,
          allowedUsers: [email],
          scopes: slackScopes,
        }),
      );
      expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
        expect.objectContaining({
          appId,
          connectionId: "fixture-connection",
          scopes: slackScopes,
          config: expect.objectContaining(
            explicitGrant
              ? { fixturePolicy: true }
              : { personalProviderOAuth: true },
          ),
        }),
      );
    },
  );

  it("denies reconnect from an app without access before changing the shared token", async () => {
    const accountId = scopedOAuthAccountId(
      "slack",
      email,
      JSON.stringify([orgId, JSON.stringify(["T_FIXTURE", "U_FIXTURE"])]),
    );
    mocks.listWorkspaceConnections.mockResolvedValue([
      {
        id: "fixture-connection",
        accountId,
        allowedApps: ["mail"],
        allowedUsers: [email],
      },
    ]);
    fetchMock.mockResolvedValueOnce(Response.json(slackGrant()));
    const event = callbackEvent("slack");
    await handleWorkspaceProviderOAuthCallback(event, "slack");
    expect(event.res.status).toBe(403);
    expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
    expect(mocks.upsertWorkspaceConnectionGrant).not.toHaveBeenCalled();
  });

  it("upgrades a read-only Zoom connection and its app grant on reconnect", async () => {
    const provider = getWorkspaceConnectionProvider("zoom");
    if (!provider) throw new Error("Missing Zoom provider");
    const requestedScopes = ["user:read:user", "meeting:write:meeting"];
    const consent = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        clientId: "fixture",
        redirectUri: "https://example.test/callback",
        state: "fixture",
        challenge: "fixture",
        provider,
        requestedScopes,
      }),
    );
    expect(consent.searchParams.get("scope")).toBe(requestedScopes.join(" "));
    const accountId = scopedOAuthAccountId(
      "zoom",
      email,
      JSON.stringify([orgId, "zoom-fixture-user"]),
    );
    const connectionId = "fixture-connection";
    const scopes = ["user:read:user"];
    mocks.listWorkspaceConnections.mockResolvedValue([
      {
        id: connectionId,
        accountId,
        allowedApps: [],
        allowedUsers: [email],
        scopes,
      },
    ]);
    mocks.getWorkspaceConnectionGrant.mockResolvedValue({
      id: "fixture-grant",
      appId,
      connectionId,
      config: {},
      credentialRefs: [],
      scopes,
    });
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ ...fixture, scope: requestedScopes.join(" ") }),
      )
      .mockResolvedValueOnce(Response.json({ id: "zoom-fixture-user" }));
    await handleWorkspaceProviderOAuthCallback(
      callbackEvent("zoom", { requestedScopes }),
      "zoom",
    );
    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        id: connectionId,
        accountId,
        scopes: requestedScopes,
      }),
    );
    expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
      expect.objectContaining({ connectionId, appId, scopes: requestedScopes }),
    );
  });

  it.each([
    {
      provider: "zoom",
      prior: zoomScopes,
      requested: ["user:read:user", "meeting:write:meeting"],
      declined: false,
    },
    {
      provider: "zoom",
      prior: ["user:read:user", "meeting:write:meeting"],
      requested: zoomScopes,
      declined: false,
    },
    {
      provider: "zoom",
      prior: ["user:read:user", "meeting:write:meeting"],
      requested: zoomScopes,
      declined: true,
    },
    {
      provider: "slack",
      prior: [...slackScopes, "search:read.public"],
      requested: slackScopes,
      declined: false,
    },
  ] as const)(
    "keeps shared $provider consent separate from the requesting app (%#)",
    async ({ provider, prior, requested, declined }) => {
      const identity =
        provider === "zoom"
          ? "zoom-fixture-user"
          : JSON.stringify(["T_FIXTURE", "U_FIXTURE"]);
      const accountId = scopedOAuthAccountId(
        provider,
        email,
        JSON.stringify([orgId, identity]),
      );
      const connectionId = "fixture-connection";
      mocks.listWorkspaceConnections.mockResolvedValue([
        {
          id: connectionId,
          accountId,
          allowedApps: [],
          allowedUsers: [email],
          ownerEmail: email,
          provider,
          orgId,
          config: {
            personalProviderOAuth: true,
            workspaceConnectionScope: "user",
          },
          scopes: [...prior, "obsolete:permission"],
        },
        {
          id: "other",
          ownerEmail: otherEmail,
          allowedUsers: [otherEmail],
          config: {
            personalProviderOAuth: true,
            workspaceConnectionScope: "user",
          },
          scopes: ["meeting:write:meeting"],
        },
      ]);
      const start = new URL(
        `https://example.test${workspaceProviderOAuthPath(provider, "start")}`,
      );
      start.searchParams.set("appId", appId);
      start.searchParams.set("targetConnectionId", connectionId);
      start.searchParams.set("scope", "user");
      start.searchParams.set("requestedScopes", requested.join(" "));
      const response = await handleWorkspaceProviderOAuthStart(
        mockEvent(new Request(start)),
        provider,
      );
      if (!(response instanceof Response))
        throw new Error("Missing consent redirect");
      const url = new URL(response.headers.get("location") ?? "");
      const combined = [...new Set([...requested, ...prior])];
      const consent =
        provider === "zoom"
          ? [
              url.searchParams.get("scope"),
              url.searchParams.get("optional_scope"),
            ]
              .filter(Boolean)
              .join(" ")
              .split(" ")
          : url.searchParams.get("user_scope")?.split(",");
      expect(consent).toEqual(combined);
      const granted = declined ? [...requested] : combined;
      if (provider === "zoom") {
        fetchMock
          .mockResolvedValueOnce(
            Response.json({ ...fixture, scope: granted.join(" ") }),
          )
          .mockResolvedValueOnce(Response.json({ id: identity }));
      } else {
        fetchMock.mockResolvedValueOnce(Response.json(slackGrant(granted)));
      }
      await handleWorkspaceProviderOAuthCallback(
        callbackEvent(provider, {
          requestedScopes: [...requested],
          personalTarget: { connectionId, accountId },
        }),
        provider,
      );
      expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
        expect.objectContaining({ id: connectionId, scopes: granted }),
      );
      expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
        expect.objectContaining({ connectionId, appId, scopes: requested }),
      );
    },
  );

  it.each(["zoom", "slack"] as const)(
    "only requests permissions from the selected %s account",
    async (provider) => {
      const requested = provider === "zoom" ? ["user:read:user"] : slackScopes;
      const extra =
        provider === "zoom" ? "meeting:write:meeting" : "search:read.public";
      const account = {
        provider,
        orgId,
        allowedApps: [],
        allowedUsers: [email],
        ownerEmail: email,
        config: {
          personalProviderOAuth: true,
          workspaceConnectionScope: "user",
        },
      };
      const start = new URL(
        `https://example.test${workspaceProviderOAuthPath(provider, "start")}`,
      );
      start.searchParams.set("appId", appId);
      start.searchParams.set("scope", "user");
      start.searchParams.set("requestedScopes", requested.join(" "));
      for (const target of [null, "a", "b"]) {
        mocks.listWorkspaceConnections.mockResolvedValue([
          {
            ...account,
            id: "a",
            accountId: "first",
            scopes: [...requested, extra],
          },
          { ...account, id: "b", accountId: "second", scopes: requested },
        ]);
        if (target) start.searchParams.set("targetConnectionId", target);
        const response = await handleWorkspaceProviderOAuthStart(
          mockEvent(new Request(start)),
          provider,
        );
        if (!(response instanceof Response))
          throw new Error("Missing redirect");
        const url = new URL(response.headers.get("location") ?? "");
        const consent =
          url.searchParams.get(
            provider === "zoom" ? "optional_scope" : "user_scope",
          ) ?? "";
        expect(consent.includes(extra)).toBe(target === "a");
      }
    },
  );

  it.each(["zoom", "slack"] as const)(
    "retries a plain %s connect only for the matched account before any write",
    async (provider) => {
      const isZoom = provider === "zoom";
      const identity = isZoom
        ? "zoom-fixture-user"
        : JSON.stringify(["T_FIXTURE", "U_FIXTURE"]);
      const accountId = scopedOAuthAccountId(
        provider,
        email,
        JSON.stringify([orgId, identity]),
      );
      const requestedScopes = isZoom ? ["user:read:user"] : slackScopes;
      const extra = isZoom ? "meeting:write:meeting" : "search:read.public";
      const connectionId = "fixture-connection";
      const options = { requestedScopes, returnUrl: "/calendar/week" };
      mocks.listWorkspaceConnections.mockResolvedValue([
        {
          id: connectionId,
          accountId,
          provider,
          orgId,
          allowedApps: [],
          allowedUsers: [email],
          ownerEmail: email,
          config: {
            personalProviderOAuth: true,
            workspaceConnectionScope: "user",
          },
          scopes: [...requestedScopes, extra],
        },
      ]);
      const consent = () => {
        if (isZoom)
          fetchMock
            .mockResolvedValueOnce(
              Response.json({ ...fixture, scope: requestedScopes.join(" ") }),
            )
            .mockResolvedValueOnce(Response.json({ id: identity }));
        else
          fetchMock.mockResolvedValueOnce(
            Response.json(slackGrant(requestedScopes)),
          );
      };
      consent();
      const retry = await handleWorkspaceProviderOAuthCallback(
        callbackEvent(provider, options),
        provider,
      );
      if (!(retry instanceof Response)) throw new Error("Missing reconnect");
      const url = new URL(retry.headers.get("location") ?? "");
      expect(url.pathname).toBe(workspaceProviderOAuthPath(provider, "start"));
      expect(url.searchParams.get("targetConnectionId")).toBe(connectionId);
      expect(url.searchParams.get("requestedScopes")).toBe(
        requestedScopes.join(" "),
      );
      expect(url.searchParams.get("return")).toBe(options.returnUrl);
      expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
      expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
      expect(mocks.upsertWorkspaceConnectionGrant).not.toHaveBeenCalled();
      consent();
      await handleWorkspaceProviderOAuthCallback(
        callbackEvent(provider, {
          ...options,
          personalTarget: { connectionId, accountId },
        }),
        provider,
      );
      expect(mocks.saveOAuthTokens).toHaveBeenCalledOnce();
      expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
        expect.objectContaining({ id: connectionId, scopes: requestedScopes }),
      );
      expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
        expect.objectContaining({
          connectionId,
          appId,
          scopes: requestedScopes,
        }),
      );
    },
  );

  it.each(["different", "gone", "revoked", "owner", "workspace"])(
    "stops a %s Zoom reconnect before writes",
    async (reason) => {
      const accountId = scopedOAuthAccountId(
        "zoom",
        email,
        JSON.stringify([orgId, "zoom-fixture-user"]),
      );
      const connectionId = "fixture-connection";
      mocks.listWorkspaceConnections.mockResolvedValue(
        reason === "gone"
          ? []
          : [
              {
                id: connectionId,
                accountId,
                provider: "zoom",
                orgId: reason === "workspace" ? "other" : orgId,
                allowedApps: reason === "revoked" ? ["other"] : [],
                allowedUsers: [email],
                ownerEmail: reason === "owner" ? otherEmail : email,
                config: {
                  personalProviderOAuth: true,
                  workspaceConnectionScope: "user",
                },
                scopes: zoomScopes,
              },
            ],
      );
      fetchMock
        .mockResolvedValueOnce(
          Response.json({ ...fixture, scope: zoomScopes.join(" ") }),
        )
        .mockResolvedValueOnce(
          Response.json({
            id: reason === "different" ? "another" : "zoom-fixture-user",
          }),
        );
      const result = await handleWorkspaceProviderOAuthCallback(
        callbackEvent("zoom", { personalTarget: { connectionId, accountId } }),
        "zoom",
      );
      const message =
        result instanceof Response
          ? await result.text()
          : JSON.stringify(result);
      expect(message).toContain(
        reason === "different"
          ? "Connect a different account"
          : reason === "revoked"
            ? "Grant this app access"
            : "unavailable for reconnection",
      );
      expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
      expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
      expect(mocks.upsertWorkspaceConnectionGrant).not.toHaveBeenCalled();
    },
  );

  it("exchanges Zoom consent and saves the hosted-recording grant", async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ ...fixture, scope: zoomScopes.join(" ") }),
      )
      .mockResolvedValueOnce(Response.json({ id: "zoom-fixture-user" }));
    const result = await handleWorkspaceProviderOAuthCallback(
      callbackEvent("zoom"),
      "zoom",
    );
    expect(result).toBeInstanceOf(Response);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "https://zoom.us/oauth/token",
      "https://api.zoom.us/v2/users/me",
    ]);
    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "zoom",
        allowedApps: [],
        allowedUsers: [email],
        scopes: zoomScopes,
        config: expect.objectContaining({ workspaceConnectionScope: "user" }),
      }),
    );
  });

  it("accepts additional Zoom scopes while recording only the requested scopes", async () => {
    const extraScopes = ["user:read:extra"];
    fetchMock
      .mockResolvedValueOnce(
        Response.json({
          ...fixture,
          scope: [...zoomScopes, ...extraScopes].join(" "),
        }),
      )
      .mockResolvedValueOnce(Response.json({ id: "zoom-fixture-user" }));
    const result = await handleWorkspaceProviderOAuthCallback(
      callbackEvent("zoom"),
      "zoom",
    );
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("location")).toContain(
      "connected=zoom",
    );
    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({ scopes: zoomScopes }),
    );
    expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
      expect.objectContaining({ scopes: zoomScopes }),
    );
  });

  it("rejects a Zoom grant missing a required scope even with extra scopes", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        ...fixture,
        scope: [zoomScopes[0], zoomScopes[1], "meeting:read:meeting"].join(" "),
      }),
    );
    const event = callbackEvent("zoom");
    await handleWorkspaceProviderOAuthCallback(event, "zoom");
    expect(event.res.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
    expect(mocks.upsertWorkspaceConnectionGrant).not.toHaveBeenCalled();
  });

  it.each([
    { extraScopes: ["identify"] },
    { extraScopes: ["identify", "users:read"] },
  ])(
    "accepts extra Slack scopes %j without recording them",
    async ({ extraScopes }) => {
      fetchMock.mockResolvedValueOnce(
        Response.json(slackGrant([...slackScopes, ...extraScopes])),
      );
      const result = await handleWorkspaceProviderOAuthCallback(
        callbackEvent("slack"),
        "slack",
      );
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get("location")).toContain(
        "connected=slack",
      );
      expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: slackScopes }),
      );
      expect(mocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
        expect.objectContaining({ scopes: slackScopes }),
      );
    },
  );

  it.each(["wrong user", "wrong org", "wrong scope", "expired state"] as const)(
    "rejects callback with %s before provider access",
    async (failure) => {
      const event = callbackEvent("slack", {
        ...(failure === "wrong user" ? { owner: otherEmail } : {}),
        ...(failure === "wrong org" ? { orgId: "second-workspace" } : {}),
        ...(failure === "wrong scope" ? { scope: "organization" } : {}),
        ...(failure === "expired state" ? { expiresAt: Date.now() - 1 } : {}),
      });
      await handleWorkspaceProviderOAuthCallback(event, "slack");
      expect(event.res.status).toBeGreaterThanOrEqual(400);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
    },
  );

  it("does not persist a bot-only response or a user grant missing the selected scopes", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ ok: true, access_token: "synthetic-bot-access" }),
    );
    await expect(
      handleWorkspaceProviderOAuthCallback(callbackEvent("slack"), "slack"),
    ).rejects.toThrow("OAuth token exchange failed");
    fetchMock.mockResolvedValueOnce(
      Response.json(slackGrant(["channels:read"])),
    );
    const event = callbackEvent("slack");
    await handleWorkspaceProviderOAuthCallback(event, "slack");
    expect(event.res.status).toBe(400);
    expect(mocks.saveOAuthTokens).not.toHaveBeenCalled();
  });
});
