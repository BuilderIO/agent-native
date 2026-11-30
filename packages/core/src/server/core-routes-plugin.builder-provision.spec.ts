import { createApp, defineEventHandler } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrgContext: vi.fn(),
  isRestricted: vi.fn(async () => false),
  writeBuilderCredentials: vi.fn(),
  hasCompletedAutomaticBuilderSignup: vi.fn(async () => true),
  hasOwnGrant: vi.fn(async () => false),
  authorizeHeadless: vi.fn(async () => undefined),
  settings: new Map<string, Record<string, unknown>>(),
  track: vi.fn(),
  recordAudit: vi.fn(async () => undefined),
}));

vi.mock("../org/context.js", () => ({ getOrgContext: mocks.getOrgContext }));

vi.mock("./personal-provider-key-policy.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("./personal-provider-key-policy.js")
  >()),
  isPersonalProviderKeyUseRestricted: mocks.isRestricted,
}));

vi.mock("./credential-provider.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./credential-provider.js")>()),
  writeBuilderCredentials: mocks.writeBuilderCredentials,
  hasCompletedAutomaticBuilderSignup: mocks.hasCompletedAutomaticBuilderSignup,
}));

vi.mock("./builder-oauth.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./builder-oauth.js")>()),
  hasOwnStoredBuilderOAuthGrantForUse: mocks.hasOwnGrant,
}));

vi.mock("./builder-headless-auth.js", () => ({
  authorizeBuilderHeadless: mocks.authorizeHeadless,
  isBuilderHeadlessAuthConfigured: () => true,
}));

vi.mock("../settings/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/store.js")>()),
  getSetting: async (key: string) => mocks.settings.get(key) ?? null,
  putSetting: async (key: string, value: Record<string, unknown>) => {
    mocks.settings.set(key, value);
  },
  deleteSetting: async (key: string) => mocks.settings.delete(key),
}));

vi.mock("../tracking/index.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../tracking/index.js")>()),
  track: mocks.track,
}));

vi.mock("../audit/org-admin.js", () => ({
  recordOrgAdminAuditEvent: mocks.recordAudit,
}));

vi.mock("./auth.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth.js")>()),
  getSession: async () => null,
}));

import type { AuthSession } from "./auth.js";
import {
  appendBuilderConnectToken,
  BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
  BUILDER_CONNECT_PARAM,
  signBuilderProvisioningToken,
} from "./builder-browser.js";
import {
  createBuilderProvisionHandler,
  activateBuilderAccount,
  reconcileBuilderSignupActivation,
  getBuilderConnectErrorKey,
  type BuilderOwnerContext,
} from "./core-routes-plugin.js";
import { SessionResolutionUnavailableError } from "./session-resolution-errors.js";

const OWNER = "owner@example.com";
const SESSION_TOKEN = "session-token-example";
const ORIGIN = "https://app.example.com";
const PATH = "/_agent-native/builder/provision";
const PROVISIONED_CREDENTIALS = {
  credentials: {
    privateKey: "bpk-example-provisioned",
    publicKey: "space-example-provisioned",
    orgName: "Agent-Native Workspace",
  },
};

function session(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    email: OWNER,
    token: SESSION_TOKEN,
    emailVerified: true,
    name: "Owner",
    ...overrides,
  };
}

let owner: BuilderOwnerContext;
let upstream: ReturnType<typeof vi.fn>;

function provisionApp() {
  const app = createApp();
  app.use(
    PATH,
    createBuilderProvisionHandler(async () => owner),
  );
  return app;
}

function post(
  body: unknown,
  headers: Record<string, string> = {},
  query = "",
): Promise<Response> {
  return provisionApp().fetch(
    new Request(`${ORIGIN}${PATH}${query}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function upstreamAnswers(status: number, body: Record<string, unknown>) {
  upstream.mockImplementation(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
}

function trackedEvents(name: string) {
  return mocks.track.mock.calls
    .filter(([event]) => event === name)
    .map(([, properties]) => properties as Record<string, unknown>);
}

function trackedSources(name: string) {
  return mocks.track.mock.calls
    .filter(([event]) => event === name)
    .map(([, , source]) => source);
}

beforeEach(() => {
  owner = { email: OWNER, session: session(), anonymous: false };
  mocks.getOrgContext.mockReset();
  mocks.getOrgContext.mockResolvedValue({
    email: OWNER,
    orgId: null,
    role: null,
  });
  mocks.isRestricted.mockReset();
  mocks.isRestricted.mockResolvedValue(false);
  mocks.writeBuilderCredentials.mockReset();
  mocks.writeBuilderCredentials.mockResolvedValue({
    scope: "user",
    scopeId: OWNER,
  });
  mocks.settings.clear();
  mocks.track.mockReset();
  mocks.recordAudit.mockClear();
  vi.stubEnv(
    BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
    "example-provisioning-secret-at-least-32-chars",
  );
  upstream = vi.fn();
  upstreamAnswers(200, PROVISIONED_CREDENTIALS);
  vi.stubGlobal("fetch", upstream);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("POST /builder/provision", () => {
  it("passes the server-owned signup receipt into credential persistence", async () => {
    const app = createApp();
    app.use(
      PATH,
      defineEventHandler((event) =>
        activateBuilderAccount(event, {
          ownerEmail: OWNER,
          session: session(),
          provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
          requestedScope: null,
          connectAttemptId: null,
          tracking: {},
          newAccountOnly: true,
          signupActivationReceipt: "design_builder_signup_v1:server-attempt",
        }),
      ),
    );
    const response = await app.fetch(
      new Request(`${ORIGIN}${PATH}`, { method: "POST" }),
    );
    expect(await response.json()).toEqual(
      expect.objectContaining({ ok: true, scope: "user" }),
    );
    expect(mocks.writeBuilderCredentials).toHaveBeenCalledWith(
      OWNER,
      expect.anything(),
      { automaticSignupReceipt: "design_builder_signup_v1:server-attempt" },
    );
  });

  it("gets a headless grant instead of creating account keys, tagged as headless", async () => {
    const app = createApp();
    app.use(
      PATH,
      defineEventHandler((event) =>
        activateBuilderAccount(event, {
          headless: true,
          ownerEmail: OWNER,
          session: session(),
          provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
          requestedScope: null,
          connectAttemptId: null,
          tracking: {},
          newAccountOnly: true,
        }),
      ),
    );
    const response = await app.fetch(
      new Request(`${ORIGIN}${PATH}`, { method: "POST" }),
    );
    expect(await response.json()).toEqual({ ok: true, scope: "user" });
    expect(mocks.authorizeHeadless).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: OWNER,
        redirectUri: expect.stringMatching(
          /\/_agent-native\/builder\/callback$/,
        ),
      }),
    );
    expect(upstream).not.toHaveBeenCalled();
    expect(mocks.writeBuilderCredentials).not.toHaveBeenCalled();
    expect(trackedEvents("builder connect succeeded")[0]).toMatchObject({
      path: "headless",
    });
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ args: { scope: "user", path: "headless" } }),
    );
  });

  it("offers existing-account sign-in when a newly provisioned credential cannot be saved", async () => {
    mocks.writeBuilderCredentials.mockRejectedValueOnce(
      new Error("credential store unavailable"),
    );
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "account_exists",
    });
    expect(mocks.writeBuilderCredentials).toHaveBeenCalledTimes(1);
    expect(mocks.track).toHaveBeenCalledWith(
      "builder connect failed",
      expect.objectContaining({ reason: "credential_write_failed" }),
      expect.anything(),
    );
  });

  it("keeps a stored connection connected when post-write audit reporting fails", async () => {
    mocks.recordAudit.mockRejectedValueOnce(new Error("audit unavailable"));
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, scope: "user" });
    expect(mocks.writeBuilderCredentials).toHaveBeenCalledTimes(1);
  });

  it("creates the account with one upstream call and stores its keys", async () => {
    mocks.settings.set("builder-disconnected", { at: 1 });
    mocks.settings.set(getBuilderConnectErrorKey(OWNER), { message: "old" });

    const response = await post(
      { provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN) },
      {},
      "?agentNativeFlow=connect_llm&agentNativeConnectSource=first_run&agentNativeApp=agent-native-clips&agentNativeTemplate=clips",
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, scope: "user" });
    expect(upstream).toHaveBeenCalledOnce();
    const [url, init] = upstream.mock.calls[0]!;
    expect(String(url)).toBe(
      "https://api.builder.io/api/v1/accounts/agent-native",
    );
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      email: OWNER,
      name: "Owner",
      agentNativeApp: "agent-native-clips",
      agentNativeTemplate: "clips",
    });
    expect(mocks.writeBuilderCredentials).toHaveBeenCalledWith(
      OWNER,
      expect.objectContaining({
        privateKey: "bpk-example-provisioned",
        publicKey: "space-example-provisioned",
      }),
      undefined,
    );
    expect(mocks.settings.has("builder-disconnected")).toBe(false);
    expect(mocks.settings.has(getBuilderConnectErrorKey(OWNER))).toBe(false);
    expect(trackedEvents("builder connect succeeded")).toEqual([
      expect.objectContaining({
        stage: "provision",
        credential_scope: "user",
        account_provisioned: true,
        agent_native_flow: "connect_llm",
        agent_native_connect_source: "first_run",
        agent_native_app: "agent-native-clips",
        agent_native_template: "clips",
      }),
    ]);
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "builder-connect",
        userEmail: OWNER,
        personal: true,
      }),
    );
  });

  it("omits the session when the analytics cookie and session header disagree", async () => {
    const response = await post(
      { provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN) },
      {
        cookie: "an_sid=cookie-session",
        "x-agent-native-session-id": "header-session",
      },
    );

    expect(response.status).toBe(200);
    expect(trackedSources("builder connect succeeded")).toEqual([
      expect.objectContaining({ userId: OWNER }),
    ]);
    expect(trackedSources("builder connect succeeded")[0]).not.toHaveProperty(
      "sessionId",
    );
  });

  it("keeps the session when the analytics cookie and header agree", async () => {
    const response = await post(
      { provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN) },
      {
        cookie: "an_sid=shared-session",
        "x-agent-native-session-id": "shared-session",
      },
    );

    expect(response.status).toBe(200);
    expect(trackedSources("builder connect succeeded")).toEqual([
      expect.objectContaining({
        userId: OWNER,
        sessionId: "shared-session",
      }),
    ]);
  });

  it("uses the analytics cookie session for popup-compatible lifecycle tracking", async () => {
    const response = await post(
      { provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN) },
      { cookie: "an_sid=popup-session" },
    );

    expect(response.status).toBe(200);
    expect(trackedSources("builder connect succeeded")).toEqual([
      expect.objectContaining({
        userId: OWNER,
        sessionId: "popup-session",
      }),
    ]);
  });

  it("uses the session header when the analytics cookie is absent", async () => {
    const response = await post(
      { provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN) },
      { "x-agent-native-session-id": "header-session" },
    );

    expect(response.status).toBe(200);
    expect(trackedSources("builder connect succeeded")).toEqual([
      expect.objectContaining({
        userId: OWNER,
        sessionId: "header-session",
      }),
    ]);
  });

  it("answers an existing Builder account with account_exists", async () => {
    upstreamAnswers(409, { code: "account_exists", error: "exists" });

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      ok: false,
      code: "account_exists",
      message:
        "A Builder.io account already exists for this email. Sign in to Builder.io to use it.",
    });
    expect(mocks.writeBuilderCredentials).not.toHaveBeenCalled();
    expect(trackedEvents("builder connect failed")).toEqual([
      expect.objectContaining({ reason: "account_exists", stage: "provision" }),
    ]);
  });

  it("signs the request to the documented account endpoint", async () => {
    await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    const [url, init] = upstream.mock.calls[0] ?? [];
    expect(String(url)).toBe(
      "https://api.builder.io/api/v1/accounts/agent-native",
    );
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
      "x-agent-native-account-version": "agent-native-account-v1",
      "x-agent-native-account-timestamp": expect.stringMatching(/^\d+$/),
      "x-agent-native-account-request-id": expect.any(String),
      "x-agent-native-account-signature": expect.any(String),
    });
  });

  it.each([
    [401, { error: "bad signature" }, "provision_rejected", /rejected/],
    [403, { error: "forbidden" }, "provision_rejected", /rejected/],
    [429, { error: "slow down" }, "provision_rate_limited", /limiting/],
    [400, { error: "bad email" }, "provision_invalid_request", /accept/],
    [422, { error: "bad name" }, "provision_invalid_request", /accept/],
    [500, { error: "boom" }, "provision_upstream_error", /trouble/],
    [503, { error: "down" }, "provision_upstream_error", /trouble/],
    [418, { error: "teapot" }, "provision_failed", /Couldn't create/],
  ])(
    "answers an upstream %i with its own typed code",
    async (status, body, code, message) => {
      upstreamAnswers(status, body);
      const response = await post({
        provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
      });
      expect(response.status).toBe(503);
      const json = (await response.json()) as { code: string; message: string };
      expect(json.code).toBe(code);
      expect(json.message).toMatch(message);
      expect(mocks.writeBuilderCredentials).not.toHaveBeenCalled();
      expect(trackedEvents("builder connect failed")).toEqual([
        expect.objectContaining({ reason: code, upstream_status: status }),
      ]);
    },
  );

  it("answers an unreachable Builder host as provision_unreachable", async () => {
    upstream.mockRejectedValue(new TypeError("fetch failed"));
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "provision_unreachable",
    });
    expect(trackedEvents("builder connect failed")).toEqual([
      expect.objectContaining({
        reason: "provision_unreachable",
        upstream_response_received: false,
        upstream_status: null,
      }),
    ]);
  });

  it("answers a timed-out Builder request as provision_timeout", async () => {
    upstream.mockRejectedValue(
      Object.assign(new Error("aborted"), { name: "TimeoutError" }),
    );
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "provision_timeout",
    });
  });

  it("answers a non-JSON success body as provision_invalid_response", async () => {
    upstream.mockResolvedValue(
      new Response("<html>gateway</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    );
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "provision_invalid_response",
    });
  });

  it("reports an upstream failure with its typed code without storing anything", async () => {
    upstreamAnswers(500, {
      code: "upstream_busy",
      error: "Could not provision steve@example.com",
      detail:
        "Provider returned access_token: sensitive-token, client_secret='sensitive-secret', and private_key=private-value",
      access_token: "sensitive-response-value",
    });

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "provision_upstream_error",
    });
    expect(mocks.writeBuilderCredentials).not.toHaveBeenCalled();
    expect(trackedEvents("builder connect failed")).toEqual([
      expect.objectContaining({
        reason: "provision_upstream_error",
        stage: "provision",
        upstream_response_received: true,
        upstream_status: 500,
        upstream_body: JSON.stringify({
          code: "upstream_busy",
          error: "Could not provision [redacted-email]",
          detail:
            "Provider returned access_token: [redacted], client_secret=[redacted], and private_key=[redacted]",
        }),
      }),
    ]);
  });

  it("redacts credentials inside escaped upstream JSON error strings", async () => {
    upstreamAnswers(502, {
      error: String.raw`Upstream returned {\"apiKey\":\"escaped-private-value\"}`,
    });

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(503);
    const event = trackedEvents("builder connect failed")[0];
    expect(event?.upstream_body).toContain("[redacted]");
    expect(event?.upstream_body).not.toContain("escaped-private-value");
  });

  it("records status and a sanitized field summary for an invalid success response", async () => {
    upstreamAnswers(200, {
      credentials: {
        privateKey: "sensitive-private-key",
      },
    });

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "provision_invalid_response",
    });
    expect(mocks.writeBuilderCredentials).not.toHaveBeenCalled();
    expect(trackedEvents("builder connect failed")).toEqual([
      expect.objectContaining({
        reason: "provision_invalid_response",
        upstream_response_received: true,
        upstream_status: 200,
        upstream_body: JSON.stringify({ fields: "credentials" }),
      }),
    ]);
  });

  it("records the diagnostic body read failure type", async () => {
    const response = new Response(JSON.stringify({ credentials: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    vi.spyOn(response, "clone").mockReturnValue({
      text: async () => {
        throw new TypeError("body stream unavailable");
      },
    } as Response);
    upstream.mockResolvedValue(response);

    const result = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(result.status).toBe(503);
    expect(trackedEvents("builder connect failed")).toEqual([
      expect.objectContaining({
        upstream_response_received: true,
        upstream_status: 200,
        upstream_body: JSON.stringify({ fields: "credentials" }),
        upstream_body_read_error_type: "TypeError",
      }),
    ]);
  });

  it("refuses an unverified email before calling Builder", async () => {
    owner = {
      email: OWNER,
      session: session({ emailVerified: false }),
      anonymous: false,
    };

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "email_not_verified" });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("refuses a missing, forged, other-session, or expired provisioning token", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const expired = signBuilderProvisioningToken(OWNER, SESSION_TOKEN);
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);

    for (const body of [
      {},
      { provisioningToken: "not.a.real.token.value" },
      {
        provisioningToken: signBuilderProvisioningToken(
          OWNER,
          "another-session-token",
        ),
      },
      {
        provisioningToken: signBuilderProvisioningToken(
          "someone-else@example.com",
          SESSION_TOKEN,
        ),
      },
      { provisioningToken: expired },
    ]) {
      const response = await post(body);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({
        ok: false,
        code: "provision_token_invalid",
      });
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("answers 503 when this deployment cannot provision accounts", async () => {
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, "");

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      code: "provision_not_configured",
    });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("rejects a cross-site request unless it carries the owner's signed connect token", async () => {
    const provisioningToken = signBuilderProvisioningToken(
      OWNER,
      SESSION_TOKEN,
    );

    const crossSite = await post(
      { provisioningToken },
      { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    );
    expect(crossSite.status).toBe(403);
    expect(await crossSite.json()).toMatchObject({ code: "cross_origin" });

    const foreignToken = new URL(
      appendBuilderConnectToken(`${ORIGIN}/x`, "someone-else@example.com"),
    ).searchParams.get(BUILDER_CONNECT_PARAM);
    const wrongOwner = await post(
      { provisioningToken, connectToken: foreignToken },
      { "sec-fetch-site": "cross-site" },
    );
    expect(wrongOwner.status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();

    const ownerToken = new URL(
      appendBuilderConnectToken(`${ORIGIN}/x`, OWNER),
    ).searchParams.get(BUILDER_CONNECT_PARAM);
    const embedded = await post(
      { provisioningToken, connectToken: ownerToken },
      { "sec-fetch-site": "cross-site" },
    );
    expect(embedded.status).toBe(200);
    expect(upstream).toHaveBeenCalledOnce();
  });

  it("only accepts a JSON POST, so a cross-site form cannot submit it", async () => {
    const provisioningToken = signBuilderProvisioningToken(
      OWNER,
      SESSION_TOKEN,
    );
    for (const contentType of [
      "application/x-www-form-urlencoded",
      "text/plain",
      "multipart/form-data; boundary=x",
    ]) {
      const response = await post(`provisioningToken=${provisioningToken}`, {
        "content-type": contentType,
      });
      expect(response.status).toBe(415);
    }

    const get = await provisionApp().fetch(new Request(`${ORIGIN}${PATH}`));
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");

    const malformed = await post("{not json");
    expect(malformed.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("requires a signed-in, non-anonymous owner", async () => {
    const provisioningToken = signBuilderProvisioningToken(
      OWNER,
      SESSION_TOKEN,
    );
    for (const context of [
      { email: undefined, session: null, anonymous: false },
      { email: "anon@example.com", session: null, anonymous: true },
    ] satisfies BuilderOwnerContext[]) {
      owner = context;
      const response = await post({ provisioningToken });
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: "unauthorized" });
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("checks the named connection before creating anything", async () => {
    mocks.getOrgContext.mockResolvedValue({
      email: OWNER,
      orgId: "org-123",
      role: "member",
    });

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
      scope: "org",
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      ok: false,
      code: "org_authorization_required",
      message:
        "Only an organization owner or admin can change the shared Builder connection.",
    });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("refuses a scopeless member activation while personal keys are restricted", async () => {
    mocks.getOrgContext.mockResolvedValue({
      email: OWNER,
      orgId: "org-123",
      role: "member",
    });
    mocks.isRestricted.mockResolvedValue(true);

    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
    });

    expect(response.status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("rejects an unknown connection scope", async () => {
    const response = await post({
      provisioningToken: signBuilderProvisioningToken(OWNER, SESSION_TOKEN),
      scope: "workspace",
    });

    expect(response.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe("automatic signup receipt custody", () => {
  it.each([
    {
      name: "solo",
      context: { email: OWNER, orgId: null, role: null },
      scope: { orgId: null, role: null, deny: expect.any(String) },
    },
    {
      name: "organization owner",
      context: { email: OWNER, orgId: "org-example", role: "owner" },
      scope: { orgId: "org-example", role: "owner", deny: null },
    },
  ])(
    "reconciles a $name through its effective credential scope",
    async ({ context, scope }) => {
      mocks.getOrgContext.mockResolvedValue(context);
      mocks.hasCompletedAutomaticBuilderSignup.mockClear();
      const app = createApp();
      app.use(
        "/receipt",
        defineEventHandler(async (event) => ({
          recovered: await reconcileBuilderSignupActivation(event, session(), {
            experimentId: "clips_builder_signup_v1",
            attempt: "receipt-attempt",
            startedAt: 100,
          }),
        })),
      );
      const r = await app.fetch(new Request(ORIGIN + "/receipt"));
      expect(await r.json()).toEqual({ recovered: true });
      expect(mocks.hasCompletedAutomaticBuilderSignup).toHaveBeenCalledWith(
        OWNER,
        "clips_builder_signup_v1:receipt-attempt",
        100,
        expect.objectContaining(scope),
      );
    },
  );
  it("reconciles a headless attempt from its stored grant, which has no receipt", async () => {
    mocks.getOrgContext.mockResolvedValue({
      email: OWNER,
      orgId: null,
      role: null,
    });
    mocks.hasCompletedAutomaticBuilderSignup.mockResolvedValueOnce(false);
    mocks.hasOwnGrant.mockResolvedValueOnce(true);
    const app = createApp();
    app.use(
      "/receipt",
      defineEventHandler(async (event) => ({
        recovered: await reconcileBuilderSignupActivation(event, session(), {
          experimentId: "design_builder_signup_v1",
          attempt: "headless-attempt",
          startedAt: 100,
        }),
      })),
    );
    const r = await app.fetch(new Request(ORIGIN + "/receipt"));
    expect(await r.json()).toEqual({ recovered: true });
  });
  it("does not read receipts when organization membership cannot be checked", async () => {
    mocks.getOrgContext.mockRejectedValue(
      new SessionResolutionUnavailableError(),
    );
    mocks.hasCompletedAutomaticBuilderSignup.mockClear();
    const app = createApp();
    app.use(
      "/receipt",
      defineEventHandler(async (event) => ({
        recovered: await reconcileBuilderSignupActivation(event, session(), {
          experimentId: "clips_builder_signup_v1",
          attempt: "receipt-attempt",
          startedAt: 100,
        }),
      })),
    );
    const r = await app.fetch(new Request(ORIGIN + "/receipt"));
    expect(r.status).toBe(503);
    expect(mocks.hasCompletedAutomaticBuilderSignup).not.toHaveBeenCalled();
  });
});
