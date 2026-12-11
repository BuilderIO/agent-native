import { createHmac } from "node:crypto";

import type { H3Event } from "h3";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const resolverMocks = vi.hoisted(() => ({
  getSetting: vi.fn(),
  getRequestOrgId: vi.fn(),
  getRequestUserEmail: vi.fn(),
  resolveSecret: vi.fn(),
}));

vi.mock("../settings/store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../settings/store.js")>();
  return {
    ...actual,
    getSetting: (...args: unknown[]) => resolverMocks.getSetting(...args),
  };
});

vi.mock("./request-context.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./request-context.js")>();
  return {
    ...actual,
    getRequestOrgId: () => resolverMocks.getRequestOrgId(),
    getRequestUserEmail: () => resolverMocks.getRequestUserEmail(),
  };
});

vi.mock("./credential-provider.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./credential-provider.js")>();
  return {
    ...actual,
    resolveSecret: (...args: unknown[]) => resolverMocks.resolveSecret(...args),
  };
});

import { ActionContractError } from "../action.js";
import {
  appendBuilderConnectToken,
  appendBuilderConnectStateCookie,
  buildBuilderCliAuthUrl,
  buildBuilderAgentUserPrompt,
  BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
  BUILDER_AGENT_NATIVE_APP_PARAM,
  BUILDER_AGENT_NATIVE_CONNECT_SOURCE_PARAM,
  BUILDER_AGENT_NATIVE_FLOW_PARAM,
  BUILDER_AGENT_NATIVE_TEMPLATE_PARAM,
  BUILDER_CALLBACK_PATH,
  BUILDER_CONNECT_PARAM,
  BUILDER_CONNECT_STATE_COOKIE,
  signBuilderProvisioningToken,
  verifyBuilderProvisioningToken,
  BUILDER_RELAY_FLOW_HEADER,
  BUILDER_RELAY_SECRET_ENV,
  BUILDER_RELAY_SIGNATURE_HEADER,
  BUILDER_RELAY_TIMESTAMP_HEADER,
  BUILDER_SIGNUP_SOURCE_PARAM,
  BUILDER_STATE_PARAM,
  createBuilderConnectState,
  createBuilderProject,
  createBuilderRelayRequest,
  ensureBuilderProject,
  findBuilderProjectForRepo,
  getBuilderBranchProjectId,
  getBuilderWorkspaceUrl,
  getBuilderCliAuthCallbackOriginForEvent,
  getBuilderBrowserConnectUrl,
  getBuilderBrowserConnectUrlForOwner,
  getBuilderBrowserOriginForEvent,
  getBuilderBrowserStatusForEvent,
  withBuilderConnectTrackingParams,
  BuilderAccountProvisioningError,
  classifyBuilderProvisioningFailure,
  isBuilderAccountAlreadyExistsError,
  isBuilderAccountProvisioningEnabled,
  isBuilderBranchingEnabled,
  isBuilderConnectCallbackUrlAllowed,
  isSignedBuilderConnectState,
  normalizeBuilderAgentAttachments,
  normalizeBuilderAgentContext,
  resolveBuilderCallbackReturnUrl,
  resolveBuilderConnectCallbackUrl,
  resolveBuilderConnectCallbackState,
  resolveBuilderPreviewRelayParentOrigin,
  resolveBuilderPreviewRelayTargetOrigin,
  registerBuilderBranchProject,
  resolveBuilderBranchProjectId,
  resolveBuilderHandoffProjectId,
  runBuilderAgent,
  removeBuilderConnectStateCookie,
  provisionBuilderAccount,
  signBuilderConnectToken,
  signBuilderCallbackState,
  signBuilderPreviewRelayState,
  verifyBuilderConnectToken,
  verifyBuilderCallbackState,
  verifyBuilderCallbackStateAndGetOwner,
  verifyBuilderConnectTokenAndGetOwner,
  verifyBuilderRelayRequest,
  type BuilderRelayCredentials,
  createBuilderBrowserCallbackErrorPage,
  createBuilderBrowserCallbackPage,
  removeBuilderSpaceMember,
} from "./builder-browser.js";

describe("Builder account provisioning", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends a signed server-to-server request and parses the returned credentials", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            credentials: {
              privateKey: "bpk-test-provisioned",
              publicKey: "space-test-provisioned",
              userId: "user-test-provisioned",
              orgName: "Agent-Native Workspace",
              orgKind: "vcp",
              subscription: "vcp:v3:level1",
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const credentials = await provisionBuilderAccount({
      email: "Owner@Example.com",
      name: "Owner",
    });

    expect(credentials).toMatchObject({
      privateKey: "bpk-test-provisioned",
      publicKey: "space-test-provisioned",
      isFreeAccount: true,
    });
    const [requestUrl, requestInit] = fetchSpy.mock.calls[0]!;
    expect(String(requestUrl)).toBe(
      "https://api.builder.io/api/v1/accounts/agent-native",
    );
    const headers = requestInit?.headers as Record<string, string>;
    const timestamp = headers["x-agent-native-account-timestamp"];
    const requestId = headers["x-agent-native-account-request-id"];
    const expectedSignature = createHmac("sha256", secret)
      .update(
        [
          "agent-native-account-v1",
          timestamp,
          requestId,
          "owner@example.com",
          "Owner",
        ].join("\n"),
      )
      .digest("base64url");
    expect(headers["x-agent-native-account-signature"]).toBe(expectedSignature);
    expect(JSON.parse(String(requestInit?.body))).toEqual({
      email: "owner@example.com",
      name: "Owner",
    });
  });

  it("signs app attribution into one-click account provisioning", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            credentials: {
              privateKey: "bpk-test-provisioned",
              publicKey: "space-test-provisioned",
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    await provisionBuilderAccount({
      email: "owner@example.com",
      name: "Owner",
      agentNativeApp: " agent-native-clips ",
      agentNativeTemplate: " clips ",
    });

    const [, requestInit] = fetchSpy.mock.calls[0]!;
    const headers = requestInit?.headers as Record<string, string>;
    const timestamp = headers["x-agent-native-account-timestamp"];
    const requestId = headers["x-agent-native-account-request-id"];
    const expectedSignature = createHmac("sha256", secret)
      .update(
        [
          "agent-native-account-v2",
          timestamp,
          requestId,
          "owner@example.com",
          "Owner",
          "agent-native-clips",
          "clips",
        ].join("\n"),
      )
      .digest("base64url");

    expect(headers["x-agent-native-account-version"]).toBe(
      "agent-native-account-v2",
    );
    expect(headers["x-agent-native-account-signature"]).toBe(expectedSignature);
    expect(JSON.parse(String(requestInit?.body))).toEqual({
      email: "owner@example.com",
      name: "Owner",
      agentNativeApp: "agent-native-clips",
      agentNativeTemplate: "clips",
    });
  });

  it("signs the new-account-only mode without downgrading when older servers reject it", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ message: "Invalid Agent-Native account request." }),
          { status: 401 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await expect(
      provisionBuilderAccount({
        email: "owner@example.com",
        name: "Owner",
        agentNativeApp: "design",
        agentNativeTemplate: "design",
        newAccountOnly: true,
      }),
    ).rejects.toThrow();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers["x-agent-native-account-version"]).toBe(
      "agent-native-account-v3",
    );
    expect(headers["x-agent-native-account-signature"]).toBe(
      createHmac("sha256", secret)
        .update(
          [
            "agent-native-account-v3",
            headers["x-agent-native-account-timestamp"],
            headers["x-agent-native-account-request-id"],
            "owner@example.com",
            "Owner",
            "design",
            "design",
            "new-account-only",
          ].join("\n"),
        )
        .digest("base64url"),
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      newAccountOnly: true,
    });
  });

  it("signs a Studio request with the space and the AN user id", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: "no" }), { status: 401 }),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await expect(
      provisionBuilderAccount({
        email: "new@example.com",
        name: "New",
        studio: {
          agentNativeUserId: "an_user_1",
          agentNativeOrgId: "org1",
          spaceId: "space-1",
        },
      }),
    ).rejects.toThrow();
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers["x-agent-native-account-signature"]).toBe(
      createHmac("sha256", secret)
        .update(
          [
            "agent-native-account-v4",
            headers["x-agent-native-account-timestamp"],
            headers["x-agent-native-account-request-id"],
            "new@example.com",
            "New",
            "",
            "",
            "studio",
            "space-1",
            "an_user_1",
            "org1",
          ].join("\n"),
        )
        .digest("base64url"),
    );
    expect(JSON.parse(String(init.body))).toEqual({
      email: "new@example.com",
      name: "New",
      studio: true,
      agentNativeUserId: "an_user_1",
      agentNativeOrgId: "org1",
      spaceId: "space-1",
    });
  });

  it("sends a Studio link to the link endpoint with the Builder token signed last", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: "no" }), { status: 401 }),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await expect(
      provisionBuilderAccount({
        email: "old@example.com",
        name: "Old",
        studio: {
          agentNativeUserId: "an_user_1",
          agentNativeOrgId: "org1",
          builderAccessToken: "fake-builder-token",
        },
      }),
    ).rejects.toThrow();
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toMatch(/\/api\/v1\/accounts\/agent-native\/link$/);
    const headers = init.headers as Record<string, string>;
    expect(headers["x-agent-native-account-signature"]).toBe(
      createHmac("sha256", secret)
        .update(
          [
            "agent-native-account-v6",
            headers["x-agent-native-account-timestamp"],
            headers["x-agent-native-account-request-id"],
            "old@example.com",
            "Old",
            "",
            "",
            "studio",
            "",
            "an_user_1",
            "org1",
            "fake-builder-token",
          ].join("\n"),
        )
        .digest("base64url"),
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      builderAccessToken: "fake-builder-token",
    });
  });

  it("signs the AN user id last when removing a Studio member", async () => {
    const secret = "test-builder-sso-secret-with-at-least-32-chars";
    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, secret);
    const fetchSpy = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await removeBuilderSpaceMember({
      email: "gone@example.com",
      spaceId: "space-1",
      agentNativeUserId: "an_user_1",
    });
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toMatch(/\/remove-member$/);
    const headers = init.headers as Record<string, string>;
    expect(headers["x-agent-native-account-signature"]).toBe(
      createHmac("sha256", secret)
        .update(
          [
            "agent-native-account-v5",
            headers["x-agent-native-account-timestamp"],
            headers["x-agent-native-account-request-id"],
            "gone@example.com",
            "",
            "",
            "",
            "remove-member",
            "space-1",
            "an_user_1",
          ].join("\n"),
        )
        .digest("base64url"),
    );
    expect(JSON.parse(String(init.body))).toEqual({
      email: "gone@example.com",
      spaceId: "space-1",
      agentNativeUserId: "an_user_1",
    });
  });

  it("only advertises account provisioning for a valid deploy secret", () => {
    expect(isBuilderAccountProvisioningEnabled()).toBe(false);

    vi.stubEnv(BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV, "too-short");
    expect(isBuilderAccountProvisioningEnabled()).toBe(false);

    vi.stubEnv(
      BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
      "test-builder-sso-secret-with-at-least-32-chars",
    );
    expect(isBuilderAccountProvisioningEnabled()).toBe(true);
  });

  it("preserves Builder's existing-account code for the login fallback", async () => {
    vi.stubEnv(
      BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
      "test-builder-sso-secret-with-at-least-32-chars",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: "account_incomplete",
              message: "An account already exists for this email.",
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    await expect(
      provisionBuilderAccount({ email: "owner@example.com" }),
    ).rejects.toMatchObject({
      name: "BuilderAccountProvisioningError",
      message: "An account already exists for this email.",
      code: "account_incomplete",
    });
  });

  it("redacts compound secrets and full Basic authorization values in diagnostics", async () => {
    vi.stubEnv(
      BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
      "test-builder-sso-secret-with-at-least-32-chars",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: "upstream_failure",
              message: "sessionToken=private-session-value",
              detail:
                "webhookSecret: private-webhook-value; signing_secret=private-signing-value, accessKey: private access key value, sessionKey=private session key value, signingKey: private signing key value, jwt: private jwt payload",
              error: "Authorization: Basic private-basic-credential",
            }),
            { status: 502, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    let provisioningError: unknown;
    try {
      await provisionBuilderAccount({ email: "owner@example.com" });
    } catch (error) {
      provisioningError = error;
    }

    expect(provisioningError).toMatchObject({ upstreamStatus: 502 });
    const diagnostic = (provisioningError as BuilderAccountProvisioningError)
      .upstreamErrorBody;
    expect(diagnostic).toContain('"message":"sessionToken=[redacted]"');
    expect(diagnostic).toContain("webhookSecret: [redacted]");
    expect(diagnostic).toContain("signing_secret=[redacted]");
    expect(diagnostic).toContain("Authorization: [redacted]");
    expect(diagnostic).toContain("accessKey: [redacted]");
    expect(diagnostic).toContain("sessionKey=[redacted]");
    expect(diagnostic).toContain("signingKey: [redacted]");
    expect(diagnostic).toContain("jwt: [redacted]");
    expect(diagnostic).not.toContain("private-session-value");
    expect(diagnostic).not.toContain("private-webhook-value");
    expect(diagnostic).not.toContain("private-signing-value");
    expect(diagnostic).not.toContain("private-basic-credential");
    expect(diagnostic).not.toContain("private access key value");
    expect(diagnostic).not.toContain("private session key value");
    expect(diagnostic).not.toContain("private signing key value");
    expect(diagnostic).not.toContain("private jwt payload");
  });

  it("redacts bare tokens inside multiply escaped upstream diagnostics", async () => {
    vi.stubEnv(
      BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
      "test-builder-sso-secret-with-at-least-32-chars",
    );
    const githubToken = `ghp_${"G".repeat(36)}`;
    const jwt = [
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
      "eyJ1c2VySWQiOiIxMjM0NTY3ODkwIn0",
      "signature-segment-value-1234567890",
    ].join(".");
    const nestedMessage = JSON.stringify(
      JSON.stringify({ detail: `${githubToken} ${jwt}` }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: nestedMessage }), {
            status: 502,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    let provisioningError: unknown;
    try {
      await provisionBuilderAccount({ email: "owner@example.com" });
    } catch (error) {
      provisioningError = error;
    }

    const diagnostic = (provisioningError as BuilderAccountProvisioningError)
      .upstreamErrorBody;
    expect(diagnostic).toContain("[redacted-token]");
    expect(diagnostic).not.toContain(githubToken);
    expect(diagnostic).not.toContain(jwt);
  });

  it("sends the signed JSON request with every account header", async () => {
    vi.stubEnv(
      BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
      "test-builder-sso-secret-with-at-least-32-chars",
    );
    const fetchSpy = vi.fn(
      async (_url: URL, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            credentials: { privateKey: "bpk-test", publicKey: "space-test" },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);
    await provisionBuilderAccount({ email: "owner@example.com" });
    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(Object.keys(init?.headers as Record<string, string>).sort()).toEqual(
      [
        "Content-Type",
        "x-agent-native-account-request-id",
        "x-agent-native-account-signature",
        "x-agent-native-account-timestamp",
        "x-agent-native-account-version",
      ],
    );
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
  });

  describe("transport failures", () => {
    beforeEach(() => {
      vi.stubEnv(
        BUILDER_ACCOUNT_PROVISIONING_SECRET_ENV,
        "test-builder-sso-secret-with-at-least-32-chars",
      );
    });

    async function failure(): Promise<BuilderAccountProvisioningError> {
      const error = await provisionBuilderAccount({
        email: "owner@example.com",
      }).then(
        () => null,
        (rejection: unknown) => rejection,
      );
      if (!(error instanceof BuilderAccountProvisioningError)) {
        throw new Error("expected a BuilderAccountProvisioningError");
      }
      return error;
    }

    it("marks a timed-out request as a timeout", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw Object.assign(new Error("aborted"), { name: "TimeoutError" });
        }),
      );
      const error = await failure();
      expect(error.transport).toBe("timeout");
      expect(error.upstreamStatus).toBeNull();
      expect(error.message).toBe(
        "Builder account provisioning timed out after 30000ms",
      );
    });

    it("marks an unreachable host as unreachable, keeping the cause message", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw new TypeError("fetch failed");
        }),
      );
      const error = await failure();
      expect(error.transport).toBe("unreachable");
      expect(error.message).toBe("fetch failed");
    });

    it("marks a non-Error rejection as unreachable with a fixed message", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue("socket closed"));
      const error = await failure();
      expect(error.transport).toBe("unreachable");
      expect(error.message).toBe("Builder account provisioning failed");
    });

    it("marks a non-JSON success as an invalid response", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("<html></html>", { status: 200 })),
      );
      const error = await failure();
      expect(error.transport).toBe("invalid_response");
      expect(error.upstreamStatus).toBe(200);
    });

    it("marks incomplete credentials as an invalid response", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(JSON.stringify({ credentials: { privateKey: "k" } }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
        ),
      );
      const error = await failure();
      expect(error.transport).toBe("invalid_response");
      expect(error.message).toBe(
        "Builder account provisioning returned incomplete credentials.",
      );
    });

    it("leaves an upstream error status without a transport failure", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () => new Response("<html>bad gateway</html>", { status: 502 }),
        ),
      );
      const error = await failure();
      expect(error.transport).toBeNull();
      expect(error.upstreamStatus).toBe(502);
    });
  });

  describe("classifyBuilderProvisioningFailure", () => {
    const upstream = (status: number) =>
      new BuilderAccountProvisioningError("x", undefined, status);
    const transport = (
      kind: "timeout" | "unreachable" | "invalid_response",
      status: number | null = null,
    ) =>
      new BuilderAccountProvisioningError(
        "x",
        undefined,
        status,
        null,
        null,
        kind,
      );

    it("names each failure mode with its own message", () => {
      expect(classifyBuilderProvisioningFailure(transport("timeout"))).toEqual({
        code: "provision_timeout",
        message: "Builder.io took too long to respond. Try again in a moment.",
      });
      expect(
        classifyBuilderProvisioningFailure(transport("unreachable")),
      ).toEqual({
        code: "provision_unreachable",
        message:
          "Couldn't reach Builder.io from this app. Check the connection and try again.",
      });
      expect(
        classifyBuilderProvisioningFailure(transport("invalid_response", 200)),
      ).toEqual({
        code: "provision_invalid_response",
        message:
          "Builder.io answered with an unexpected response while creating your account. Try again or sign in with an existing account.",
      });
      for (const status of [401, 403]) {
        expect(classifyBuilderProvisioningFailure(upstream(status))).toEqual({
          code: "provision_rejected",
          message:
            "Builder.io rejected account creation from this app. Sign in with an existing Builder.io account instead.",
        });
      }
      expect(classifyBuilderProvisioningFailure(upstream(429))).toEqual({
        code: "provision_rate_limited",
        message:
          "Builder.io is limiting account creation right now. Wait a minute and try again.",
      });
      for (const status of [400, 422]) {
        expect(classifyBuilderProvisioningFailure(upstream(status))).toEqual({
          code: "provision_invalid_request",
          message:
            "Builder.io couldn't accept the account details for this email. Sign in with an existing Builder.io account instead.",
        });
      }
      for (const status of [500, 502, 599]) {
        expect(classifyBuilderProvisioningFailure(upstream(status))).toEqual({
          code: "provision_upstream_error",
          message: "Builder.io is having trouble right now. Try again shortly.",
        });
      }
    });

    it("keeps the generic code only for what has no reading", () => {
      const generic = {
        code: "provision_failed",
        message:
          "Couldn't create your Builder.io account. Try again or sign in with an existing account.",
      };
      expect(classifyBuilderProvisioningFailure(null)).toEqual(generic);
      expect(classifyBuilderProvisioningFailure(upstream(404))).toEqual(
        generic,
      );
      expect(classifyBuilderProvisioningFailure(upstream(499))).toEqual(
        generic,
      );
      expect(
        classifyBuilderProvisioningFailure(
          new BuilderAccountProvisioningError("x"),
        ),
      ).toEqual(generic);
    });
  });

  it("classifies existing-account errors across runtime boundaries", () => {
    expect(
      isBuilderAccountAlreadyExistsError({
        name: "BuilderAccountProvisioningError",
        code: "account_incomplete",
      }),
    ).toBe(true);
    expect(
      isBuilderAccountAlreadyExistsError({
        name: "BuilderAccountProvisioningError",
        code: "account_provisioning",
      }),
    ).toBe(false);
  });
});

function createBuilderBrowserEvent(
  headers: Record<string, string>,
  remoteAddress = "127.0.0.1",
  socket: { encrypted?: boolean } = {},
): H3Event {
  const requestHeaders = new Headers(headers);
  return {
    req: {
      method: "GET",
      url: "https://agent-workspace.builder.io/_agent-native/builder/status",
      headers: requestHeaders,
      context: { clientAddress: remoteAddress },
    },
    url: new URL(
      "https://agent-workspace.builder.io/_agent-native/builder/status",
    ),
    res: {
      headers: new Headers(),
      status: 200,
    },
    node: {
      req: {
        headers,
        socket: { remoteAddress, ...socket },
        url: "/_agent-native/builder/status",
        method: "GET",
      },
    },
    headers: requestHeaders,
    context: {},
    path: "/_agent-native/builder/status",
  } as unknown as H3Event;
}

const BUILDER_ORIGIN_ENV_KEYS = [
  "WORKSPACE_OAUTH_ORIGIN",
  "VITE_WORKSPACE_OAUTH_ORIGIN",
  "APP_URL",
  "VITE_APP_URL",
  "BETTER_AUTH_URL",
  "VITE_BETTER_AUTH_URL",
  "URL",
  "DEPLOY_URL",
  "WORKSPACE_GATEWAY_URL",
  "VITE_WORKSPACE_GATEWAY_URL",
  "FUSION_ENV_ORIGIN",
  "VITE_FUSION_ENV_ORIGIN",
  "BUILDER_PREVIEW_URL",
  "VITE_BUILDER_PREVIEW_URL",
] as const;

function clearBuilderOriginEnv(): void {
  for (const key of BUILDER_ORIGIN_ENV_KEYS) delete process.env[key];
}

function setOnlyBuilderAppUrl(origin: string): void {
  clearBuilderOriginEnv();
  process.env.APP_URL = origin;
}

describe("Builder callback CSRF state", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    // Pin the secret so signed tokens are stable across calls and the
    // .env.local autogeneration in resolveAuthSecret never fires.
    delete process.env.OAUTH_STATE_SECRET;
    process.env.BETTER_AUTH_SECRET = "test-secret-9f2a7c";
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("signBuilderCallbackState / verifyBuilderCallbackState", () => {
    it("verifies a fresh, well-formed token bound to the same email", () => {
      const token = signBuilderCallbackState("alice@example.com");
      expect(verifyBuilderCallbackState(token, "alice@example.com")).toBe(true);
    });

    it("produces a 4-segment dotted token (nonce.email.ts.mac)", () => {
      const token = signBuilderCallbackState("alice@example.com");
      expect(token.split(".")).toHaveLength(4);
    });

    it("yields different tokens on repeat calls (nonce randomness)", () => {
      const a = signBuilderCallbackState("alice@example.com");
      const b = signBuilderCallbackState("alice@example.com");
      expect(a).not.toBe(b);
    });

    it("rejects an empty / null / non-string token", () => {
      expect(verifyBuilderCallbackState(null, "alice@example.com")).toBe(false);
      expect(verifyBuilderCallbackState(undefined, "alice@example.com")).toBe(
        false,
      );
      expect(verifyBuilderCallbackState("", "alice@example.com")).toBe(false);
    });

    it("rejects a malformed token (wrong segment count)", () => {
      expect(
        verifyBuilderCallbackState("only.three.segments", "alice@example.com"),
      ).toBe(false);
      expect(
        verifyBuilderCallbackState(
          "five.segments.are.too.many",
          "alice@example.com",
        ),
      ).toBe(false);
    });

    it("rejects a token whose MAC was tampered with", () => {
      const token = signBuilderCallbackState("alice@example.com");
      const parts = token.split(".");
      parts[3] = parts[3].slice(0, -1) + (parts[3].endsWith("A") ? "B" : "A");
      const tampered = parts.join(".");
      expect(verifyBuilderCallbackState(tampered, "alice@example.com")).toBe(
        false,
      );
    });

    it("rejects a token signed for a different email (cross-session replay)", () => {
      const aliceToken = signBuilderCallbackState("alice@example.com");
      expect(verifyBuilderCallbackState(aliceToken, "bob@example.com")).toBe(
        false,
      );
    });

    it("rejects a token whose embedded email was swapped post-sign", () => {
      const token = signBuilderCallbackState("alice@example.com");
      const [nonce, _emailEncoded, ts, mac] = token.split(".");
      const swappedEmail = Buffer.from("bob@example.com", "utf8").toString(
        "base64url",
      );
      const forged = `${nonce}.${swappedEmail}.${ts}.${mac}`;
      expect(verifyBuilderCallbackState(forged, "bob@example.com")).toBe(false);
    });

    it("rejects a token signed with a different secret (cross-deploy replay)", () => {
      const token = signBuilderCallbackState("alice@example.com");
      process.env.BETTER_AUTH_SECRET = "rotated-secret";
      expect(verifyBuilderCallbackState(token, "alice@example.com")).toBe(
        false,
      );
    });

    it("rejects an expired token (older than 10 min)", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-04-24T12:00:00.000Z"));
      const token = signBuilderCallbackState("alice@example.com");
      vi.setSystemTime(new Date("2026-04-24T12:11:00.000Z"));
      expect(verifyBuilderCallbackState(token, "alice@example.com")).toBe(
        false,
      );
    });

    it("accepts a token within the TTL window", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-04-24T12:00:00.000Z"));
      const token = signBuilderCallbackState("alice@example.com");
      vi.setSystemTime(new Date("2026-04-24T12:09:00.000Z"));
      expect(verifyBuilderCallbackState(token, "alice@example.com")).toBe(true);
    });

    it("extracts the owner email from a valid callback state", () => {
      const token = signBuilderCallbackState("alice@example.com");

      expect(verifyBuilderCallbackStateAndGetOwner(token)).toBe(
        "alice@example.com",
      );
    });

    it("rejects a token whose timestamp is far in the future", () => {
      const token = signBuilderCallbackState("alice@example.com");
      const [nonce, email, _ts, mac] = token.split(".");
      const futureTs = Date.now() + 60 * 60 * 1000;
      const forged = `${nonce}.${email}.${futureTs}.${mac}`;
      expect(verifyBuilderCallbackState(forged, "alice@example.com")).toBe(
        false,
      );
    });

    it("rejects a token with a non-numeric timestamp", () => {
      const token = signBuilderCallbackState("alice@example.com");
      const [nonce, email, _ts, mac] = token.split(".");
      const forged = `${nonce}.${email}.notanumber.${mac}`;
      expect(verifyBuilderCallbackState(forged, "alice@example.com")).toBe(
        false,
      );
    });

    it("handles emails with special characters (plus addressing, subdomains)", () => {
      const emails = [
        "user+tag@example.com",
        "bob@subdomain.example.co.uk",
        "name@xn--e1afmapc.xn--p1ai",
      ];
      for (const email of emails) {
        const token = signBuilderCallbackState(email);
        expect(verifyBuilderCallbackState(token, email)).toBe(true);
      }
    });

    it("rejects a token when session email differs only by case", () => {
      const token = signBuilderCallbackState("Alice@Example.com");
      expect(verifyBuilderCallbackState(token, "alice@example.com")).toBe(
        false,
      );
    });

    it("works with the AUTH_MODE=local bypass email", () => {
      const token = signBuilderCallbackState("local@localhost");
      expect(verifyBuilderCallbackState(token, "local@localhost")).toBe(true);
    });
  });

  describe("signBuilderConnectToken / verifyBuilderConnectToken", () => {
    it("verifies a fresh token bound to the same owner email", () => {
      const token = signBuilderConnectToken("alice@example.com");
      expect(verifyBuilderConnectToken(token, "alice@example.com")).toBe(true);
    });

    it("rejects a token signed for a different owner email", () => {
      const token = signBuilderConnectToken("alice@example.com");
      expect(verifyBuilderConnectToken(token, "bob@example.com")).toBe(false);
    });

    it("keeps connect tokens separate from callback state tokens", () => {
      const callbackToken = signBuilderCallbackState("alice@example.com");
      expect(
        verifyBuilderConnectToken(callbackToken, "alice@example.com"),
      ).toBe(false);
    });

    it("rejects expired connect tokens", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-04-24T12:00:00.000Z"));
      const token = signBuilderConnectToken("alice@example.com");
      vi.setSystemTime(new Date("2026-04-24T12:11:00.000Z"));
      expect(verifyBuilderConnectToken(token, "alice@example.com")).toBe(false);
    });

    it("appends a verifiable connect token to the surfaced URL", () => {
      const connectUrl = appendBuilderConnectToken(
        "https://alice.agent-native.com/_agent-native/builder/connect",
        "alice@example.com",
      );
      const token = new URL(connectUrl).searchParams.get(BUILDER_CONNECT_PARAM);
      expect(token).toBeTruthy();
      expect(verifyBuilderConnectToken(token, "alice@example.com")).toBe(true);
    });

    it("extracts the owner email from a valid connect token", () => {
      const token = signBuilderConnectToken("alice@example.com");

      expect(verifyBuilderConnectTokenAndGetOwner(token)).toBe(
        "alice@example.com",
      );
    });

    it("does not extract an owner from a forged connect token", () => {
      const token = signBuilderConnectToken("alice@example.com");
      const parts = token.split(".");
      parts[1] = Buffer.from("bob@example.com", "utf8").toString("base64url");

      expect(verifyBuilderConnectTokenAndGetOwner(parts.join("."))).toBeNull();
    });

    it("builds an owner-signed connect URL for server-rendered cards", () => {
      const connectUrl = getBuilderBrowserConnectUrlForOwner(
        "https://alice.agent-native.com",
        "alice@example.com",
      );
      const parsed = new URL(connectUrl);
      const token = parsed.searchParams.get(BUILDER_CONNECT_PARAM);

      expect(parsed.pathname).toBe("/_agent-native/builder/connect");
      expect(token).toBeTruthy();
      expect(verifyBuilderConnectTokenAndGetOwner(token)).toBe(
        "alice@example.com",
      );
    });
  });

  describe("signBuilderProvisioningToken / verifyBuilderProvisioningToken", () => {
    it("binds the provisioning proof to the verified email and auth session", () => {
      const token = signBuilderProvisioningToken(
        "alice@example.com",
        "session-alice",
      );

      expect(
        verifyBuilderProvisioningToken(
          token,
          "alice@example.com",
          "session-alice",
        ),
      ).toBe(true);
      expect(
        verifyBuilderProvisioningToken(
          token,
          "alice@example.com",
          "session-bob",
        ),
      ).toBe(false);
      expect(
        verifyBuilderProvisioningToken(
          token,
          "bob@example.com",
          "session-alice",
        ),
      ).toBe(false);
    });

    it("rejects an expired provisioning proof", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-04-24T12:00:00.000Z"));
      const token = signBuilderProvisioningToken(
        "alice@example.com",
        "session-alice",
      );
      vi.setSystemTime(new Date("2026-04-24T12:11:00.000Z"));

      expect(
        verifyBuilderProvisioningToken(
          token,
          "alice@example.com",
          "session-alice",
        ),
      ).toBe(false);
    });
  });

  describe("Builder connect OAuth state", () => {
    it("uses the stable OAuth state secret when auth secret is absent", () => {
      delete process.env.BETTER_AUTH_SECRET;
      process.env.OAUTH_STATE_SECRET = "oauth-state-secret-for-tests";

      const state = createBuilderConnectState();

      delete process.env.OAUTH_STATE_SECRET;
      process.env.OAUTH_STATE_SECRET = "oauth-state-secret-for-tests";
      expect(isSignedBuilderConnectState(state)).toBe(true);
    });

    it("accepts an in-flight state signed with the previous auth secret", () => {
      const state = createBuilderConnectState();
      process.env.OAUTH_STATE_SECRET = "oauth-state-secret-for-tests";

      expect(isSignedBuilderConnectState(state)).toBe(true);
    });

    it("creates a signed OAuth state", () => {
      expect(isSignedBuilderConnectState(createBuilderConnectState())).toBe(
        true,
      );
      expect(isSignedBuilderConnectState("not-a-state")).toBe(false);
    });

    it("allows Railway HTTPS same-origin callback URLs", () => {
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "https",
      });
      expect(
        isBuilderConnectCallbackUrlAllowed(
          "https://myapp.up.railway.app/_agent-native/builder/callback",
          event,
        ),
      ).toBe(true);
    });

    it("rejects foreign-origin callback URLs", () => {
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "https",
      });
      expect(
        isBuilderConnectCallbackUrlAllowed(
          "https://evil.example.com/_agent-native/builder/callback",
          event,
        ),
      ).toBe(false);
    });

    it("rejects production HTTP callback URLs", () => {
      process.env.NODE_ENV = "production";
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "http",
      });
      expect(
        isBuilderConnectCallbackUrlAllowed(
          "http://myapp.up.railway.app/_agent-native/builder/callback",
          event,
        ),
      ).toBe(false);
    });

    it("allows loopback HTTP outside production", () => {
      process.env.NODE_ENV = "development";
      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:3000",
        "x-forwarded-proto": "http",
      });
      expect(
        isBuilderConnectCallbackUrlAllowed(
          "http://127.0.0.1:3000/_agent-native/builder/callback",
          event,
        ),
      ).toBe(true);
    });

    it("builds the fixed same-origin OAuth callback URL", () => {
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "https",
      });
      expect(resolveBuilderConnectCallbackUrl(event)).toBe(
        "https://myapp.up.railway.app/_agent-native/builder/callback",
      );
    });

    it("binds the OAuth state into the registered callback URL", () => {
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "https",
      });
      expect(resolveBuilderConnectCallbackUrl(event, "<STATE_EXAMPLE>")).toBe(
        "https://myapp.up.railway.app/_agent-native/builder/callback?state=%3CSTATE_EXAMPLE%3E",
      );
    });

    it("keeps Builder-hosted app connect callbacks on the active app origin", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://default-template.netlify.app");
      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host": "the-grand-tour.builder.cloud",
        "x-forwarded-proto": "https",
      });

      const callbackUrl = resolveBuilderConnectCallbackUrl(
        event,
        "<STATE_EXAMPLE>",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://the-grand-tour.builder.cloud/_agent-native/builder/connect",
      );
      expect(callbackUrl).toBe(
        "https://the-grand-tour.builder.cloud/_agent-native/builder/callback?state=%3CSTATE_EXAMPLE%3E",
      );
      expect(isBuilderConnectCallbackUrlAllowed(callbackUrl!, event)).toBe(
        true,
      );
      expect(
        isBuilderConnectCallbackUrlAllowed(
          "https://other.builder.cloud/_agent-native/builder/callback",
          event,
        ),
      ).toBe(false);
    });

    it("ignores a spoofed Builder Cloud forwarded host from a direct request", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://default-template.netlify.app");
      const event = createBuilderBrowserEvent({
        host: "app.example.com",
        "x-forwarded-host": "attacker.builder.cloud",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://default-template.netlify.app/_agent-native/builder/connect",
      );
      expect(resolveBuilderConnectCallbackUrl(event, "<STATE_EXAMPLE>")).toBe(
        "https://default-template.netlify.app/_agent-native/builder/callback?state=%3CSTATE_EXAMPLE%3E",
      );
    });

    it("sends a Netlify-proxied Builder Cloud site to its declared APP_URL", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://secret-santa.builder.cloud");
      process.env.URL = "https://nimble-dolphin-656dea.netlify.app";
      process.env.DEPLOY_URL =
        "https://abc123--nimble-dolphin-656dea.netlify.app";
      const event = createBuilderBrowserEvent(
        {
          host: "nimble-dolphin-656dea.netlify.app",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      const callbackUrl = resolveBuilderConnectCallbackUrl(
        event,
        "<STATE_EXAMPLE>",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://secret-santa.builder.cloud/_agent-native/builder/connect",
      );
      expect(callbackUrl).toBe(
        "https://secret-santa.builder.cloud/_agent-native/builder/callback?state=%3CSTATE_EXAMPLE%3E",
      );
      expect(isBuilderConnectCallbackUrlAllowed(callbackUrl!, event)).toBe(
        true,
      );
    });

    it("keeps an inbound origin the app declared", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://app.example.com");
      process.env.BETTER_AUTH_TRUSTED_ORIGINS = "https://other.example.com";
      const event = createBuilderBrowserEvent(
        { host: "other.example.com", "x-forwarded-proto": "https" },
        "203.0.113.10",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://other.example.com/_agent-native/builder/connect",
      );
    });

    it("keeps the inbound Netlify origin when the app declares none", () => {
      process.env.NODE_ENV = "production";
      clearBuilderOriginEnv();
      process.env.URL = "https://nimble-dolphin-656dea.netlify.app";
      const event = createBuilderBrowserEvent(
        {
          host: "nimble-dolphin-656dea.netlify.app",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://nimble-dolphin-656dea.netlify.app/_agent-native/builder/connect",
      );
    });

    it("ignores a forwarded Builder Cloud host without a proxy host", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://default-template.netlify.app");
      const event = createBuilderBrowserEvent({
        "x-forwarded-host": "attacker.builder.cloud",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://default-template.netlify.app/_agent-native/builder/connect",
      );
      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "https://default-template.netlify.app",
      );
    });

    it("ignores a forwarded Builder Cloud host from an untrusted loopback host", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://default-template.netlify.app");
      const event = createBuilderBrowserEvent(
        {
          host: "127.0.0.1:8080",
          "x-forwarded-host": "attacker.builder.cloud",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://default-template.netlify.app/_agent-native/builder/connect",
      );
      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "https://default-template.netlify.app",
      );
    });

    it("ignores an unconfigured direct Builder Cloud host", () => {
      process.env.NODE_ENV = "production";
      setOnlyBuilderAppUrl("https://default-template.netlify.app");
      const event = createBuilderBrowserEvent(
        {
          host: "attacker.builder.cloud",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://default-template.netlify.app/_agent-native/builder/connect",
      );
      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "https://default-template.netlify.app",
      );
      expect(resolveBuilderConnectCallbackUrl(event, "<STATE_EXAMPLE>")).toBe(
        "https://default-template.netlify.app/_agent-native/builder/callback?state=%3CSTATE_EXAMPLE%3E",
      );
    });

    it("fails closed for a direct Builder Cloud host without origin config", () => {
      process.env.NODE_ENV = "production";
      clearBuilderOriginEnv();
      const event = createBuilderBrowserEvent(
        {
          host: "attacker.builder.cloud",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      expect(getBuilderBrowserOriginForEvent(event)).toBe("");
      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe("");
      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe("");
      expect(resolveBuilderConnectCallbackUrl(event, "<STATE_EXAMPLE>")).toBe(
        null,
      );
    });

    it("does not reuse a rejected forwarded host without a configured origin", () => {
      process.env.NODE_ENV = "production";
      clearBuilderOriginEnv();
      const event = createBuilderBrowserEvent(
        {
          host: "127.0.0.1:8080",
          "x-forwarded-host": "attacker.builder.cloud",
          "x-forwarded-proto": "https",
        },
        "203.0.113.10",
      );

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://127.0.0.1:8080/_agent-native/builder/connect",
      );
      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "https://127.0.0.1:8080",
      );
    });

    it("recovers state from the callback cookie when Builder omits query state", () => {
      const state = createBuilderConnectState();
      const otherState = createBuilderConnectState();

      expect(resolveBuilderConnectCallbackState(null, state)).toEqual({
        state,
        resetStateCookie: false,
      });
      expect(resolveBuilderConnectCallbackState(state, state)).toEqual({
        state,
        resetStateCookie: false,
      });
      expect(
        resolveBuilderConnectCallbackState("returned-state", null),
      ).toEqual({ state: "returned-state", resetStateCookie: false });
      expect(resolveBuilderConnectCallbackState(null, null)).toEqual({
        state: null,
        resetStateCookie: false,
      });
      expect(BUILDER_CONNECT_STATE_COOKIE).toBe("an_builder_connect_state");

      const concurrentCookie = appendBuilderConnectStateCookie(
        appendBuilderConnectStateCookie(null, state),
        otherState,
      );
      expect(
        resolveBuilderConnectCallbackState(state, concurrentCookie),
      ).toEqual({ state, resetStateCookie: false });
      expect(removeBuilderConnectStateCookie(concurrentCookie, state)).toBe(
        otherState,
      );
    });

    it("resets the cookie when ambiguity is why the callback cannot resolve", () => {
      const state = createBuilderConnectState();
      const otherState = createBuilderConnectState();
      const concurrentCookie = appendBuilderConnectStateCookie(
        appendBuilderConnectStateCookie(null, state),
        otherState,
      );

      expect(
        resolveBuilderConnectCallbackState(null, concurrentCookie),
      ).toEqual({ state: null, resetStateCookie: true });

      expect(
        resolveBuilderConnectCallbackState(
          "unexpected-state",
          concurrentCookie,
        ),
      ).toEqual({ state: null, resetStateCookie: false });
    });

    it("lets the next restart succeed after a failed attempt instead of poisoning it", () => {
      const first = createBuilderConnectState();
      let cookie = appendBuilderConnectStateCookie(null, first);

      cookie = removeBuilderConnectStateCookie(cookie, first);
      expect(cookie).toBe("");

      const second = createBuilderConnectState();
      cookie = appendBuilderConnectStateCookie(cookie, second);
      expect(resolveBuilderConnectCallbackState(null, cookie)).toEqual({
        state: second,
        resetStateCookie: false,
      });
    });

    it("recovers on the restart after an ambiguous callback clears the cookie", () => {
      const first = createBuilderConnectState();
      const second = createBuilderConnectState();
      let cookie = appendBuilderConnectStateCookie(
        appendBuilderConnectStateCookie(null, first),
        second,
      );

      const ambiguous = resolveBuilderConnectCallbackState(null, cookie);
      expect(ambiguous.state).toBeNull();
      expect(ambiguous.resetStateCookie).toBe(true);
      if (ambiguous.resetStateCookie) cookie = "";

      const third = createBuilderConnectState();
      cookie = appendBuilderConnectStateCookie(cookie, third);
      expect(cookie).toBe(third);
      expect(resolveBuilderConnectCallbackState(null, cookie)).toEqual({
        state: third,
        resetStateCookie: false,
      });
    });

    it("still fails closed for poisoned and oversized state cookies", () => {
      const state = createBuilderConnectState();
      const poisoned = `${state},not-a-signed-state`;
      expect(resolveBuilderConnectCallbackState(null, poisoned)).toEqual({
        state: null,
        resetStateCookie: true,
      });
      expect(resolveBuilderConnectCallbackState(state, poisoned)).toEqual({
        state: null,
        resetStateCookie: true,
      });

      const oversized = Array.from({ length: 5 }, () =>
        createBuilderConnectState(),
      ).join(",");
      expect(resolveBuilderConnectCallbackState(null, oversized)).toEqual({
        state: null,
        resetStateCookie: true,
      });
    });

    it("rejects building a callback URL when the request origin is HTTP in production", () => {
      process.env.NODE_ENV = "production";
      const event = createBuilderBrowserEvent({
        host: "myapp.up.railway.app",
        "x-forwarded-proto": "http",
      });
      expect(resolveBuilderConnectCallbackUrl(event)).toBeNull();
    });
  });

  describe("Builder browser connect URL", () => {
    it.each([
      {
        host: "localhost:4400",
        remoteAddress: "127.0.0.1",
        socket: {},
        origin: "http://localhost:4400",
      },
      {
        host: "localhost:4400",
        remoteAddress: "127.0.0.1",
        socket: { encrypted: true },
        origin: "https://localhost:4400",
      },
      {
        host: "preview-example.builderio.xyz",
        remoteAddress: "203.0.113.10",
        socket: {},
        origin: "https://preview-example.builderio.xyz",
      },
    ])(
      "uses $origin in production without a forwarded protocol",
      ({ host, remoteAddress, socket, origin }) => {
        process.env.NODE_ENV = "production";
        clearBuilderOriginEnv();
        const event = createBuilderBrowserEvent(
          { host },
          remoteAddress,
          socket,
        );

        expect(
          new URL(getBuilderBrowserStatusForEvent(event).connectUrl).origin,
        ).toBe(origin);
      },
    );
  });

  describe("buildBuilderCliAuthUrl", () => {
    it("builds a clean redirect_url (no _an_state) when state is null", () => {
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com",
        null,
      );
      const parsed = new URL(cliAuthUrl);
      const redirectUrl = parsed.searchParams.get("redirect_url");
      expect(redirectUrl).toBeTruthy();
      const parsedRedirect = new URL(redirectUrl!);
      expect(parsedRedirect.pathname).toBe(BUILDER_CALLBACK_PATH);
      expect(parsed.searchParams.get("cli")).toBe("true");
      expect(parsedRedirect.searchParams.has(BUILDER_STATE_PARAM)).toBe(false);
    });

    it("Builder can append p-key/api-key to a clean redirect_url", () => {
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com",
        null,
      );
      const redirectUrl = new URL(cliAuthUrl).searchParams.get("redirect_url")!;
      const finalUrl = new URL(redirectUrl);
      finalUrl.searchParams.set("p-key", "bpk-test-private-key");
      finalUrl.searchParams.set("api-key", "test-api-key");
      finalUrl.searchParams.set("user-id", "user-123");
      finalUrl.searchParams.set("org-name", "Acme");
      finalUrl.searchParams.set("kind", "team");
      expect(finalUrl.searchParams.has(BUILDER_STATE_PARAM)).toBe(false);
      expect(finalUrl.searchParams.get("p-key")).toBe("bpk-test-private-key");
      expect(finalUrl.searchParams.get("api-key")).toBe("test-api-key");
    });

    it("still supports an optional state param for legacy/testing use", () => {
      const state = signBuilderCallbackState("alice@example.com");
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com",
        state,
      );
      const parsed = new URL(cliAuthUrl);
      const redirectUrl = parsed.searchParams.get("redirect_url");
      expect(redirectUrl).toBeTruthy();
      const parsedRedirect = new URL(redirectUrl!);
      expect(parsedRedirect.searchParams.get(BUILDER_STATE_PARAM)).toBe(state);
    });

    it("omits the state param when no state is provided", () => {
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com",
      );
      const redirectUrl = new URL(cliAuthUrl).searchParams.get("redirect_url")!;
      expect(new URL(redirectUrl).searchParams.has(BUILDER_STATE_PARAM)).toBe(
        false,
      );
    });

    it("normalizes a trailing slash in the origin", () => {
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com/",
      );
      const redirectUrl = new URL(cliAuthUrl).searchParams.get("redirect_url")!;
      const parsedRedirect = new URL(redirectUrl);
      expect(parsedRedirect.origin).toBe("https://alice.agent-native.com");
      expect(parsedRedirect.pathname).toBe(BUILDER_CALLBACK_PATH);
      expect(parsedRedirect.searchParams.get(BUILDER_SIGNUP_SOURCE_PARAM)).toBe(
        "agent-native",
      );
    });

    it("preserves APP_BASE_PATH in redirect and preview URLs", () => {
      process.env.APP_BASE_PATH = "/docs/";
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com/",
      );
      const parsed = new URL(cliAuthUrl);
      const redirectUrl = parsed.searchParams.get("redirect_url");
      expect(redirectUrl).toBeTruthy();
      const parsedRedirect = new URL(redirectUrl!);
      expect(parsedRedirect.origin).toBe("https://alice.agent-native.com");
      expect(parsedRedirect.pathname).toBe(
        "/docs/_agent-native/builder/callback",
      );
      expect(parsed.searchParams.get("preview_url")).toBe(
        "https://alice.agent-native.com/docs",
      );
    });

    it("adds Agent-Native signup attribution to cli-auth and callback URLs", () => {
      const cliAuthUrl = buildBuilderCliAuthUrl(
        "https://alice.agent-native.com",
        signBuilderCallbackState("alice@example.com"),
        {
          tracking: {
            agentNativeFlow: "background_agent",
            agentNativeConnectSource: "connect_builder_card",
            agentNativeApp: "agent-native-clips",
            agentNativeTemplate: "clips",
          },
        },
      );
      const parsed = new URL(cliAuthUrl);
      const redirectUrl = new URL(parsed.searchParams.get("redirect_url")!);

      for (const params of [parsed.searchParams, redirectUrl.searchParams]) {
        expect(params.get(BUILDER_SIGNUP_SOURCE_PARAM)).toBe("agent-native");
        expect(params.get(BUILDER_AGENT_NATIVE_FLOW_PARAM)).toBe(
          "background_agent",
        );
        expect(params.get(BUILDER_AGENT_NATIVE_CONNECT_SOURCE_PARAM)).toBe(
          "connect_builder_card",
        );
        expect(params.get(BUILDER_AGENT_NATIVE_APP_PARAM)).toBe(
          "agent-native-clips",
        );
        expect(params.get(BUILDER_AGENT_NATIVE_TEMPLATE_PARAM)).toBe("clips");
      }
      expect(parsed.searchParams.get("utm_source")).toBe("agent-native");
      expect(parsed.searchParams.get("utm_medium")).toBe("product");
      expect(parsed.searchParams.get("utm_campaign")).toBe("onboarding");
      expect(parsed.searchParams.get("utm_content")).toBe(
        "connect_builder_card",
      );
      expect(redirectUrl.searchParams.has("utm_source")).toBe(false);
    });

    it("adds Agent-Native signup attribution to standard OAuth URLs", () => {
      const authorizationUrl = withBuilderConnectTrackingParams(
        "https://mcp.builder.io/oauth/authorize?client_id=test#consent",
        {
          agentNativeFlow: "connect_llm",
          agentNativeConnectSource: "first_run_onboarding",
          agentNativeApp: "agent-native-clips",
          agentNativeTemplate: "clips",
        },
      );
      const params = new URL(authorizationUrl).searchParams;

      expect(params.get(BUILDER_SIGNUP_SOURCE_PARAM)).toBe("agent-native");
      expect(params.get(BUILDER_AGENT_NATIVE_FLOW_PARAM)).toBe("connect_llm");
      expect(params.get(BUILDER_AGENT_NATIVE_CONNECT_SOURCE_PARAM)).toBe(
        "first_run_onboarding",
      );
      expect(params.get(BUILDER_AGENT_NATIVE_APP_PARAM)).toBe(
        "agent-native-clips",
      );
      expect(params.get(BUILDER_AGENT_NATIVE_TEMPLATE_PARAM)).toBe("clips");
      expect(new URL(authorizationUrl).hash).toBe("#consent");
    });

    it("preserves APP_BASE_PATH in the surfaced connect URL", () => {
      process.env.APP_BASE_PATH = "/docs/";
      expect(
        getBuilderBrowserConnectUrl("https://alice.agent-native.com/"),
      ).toBe(
        "https://alice.agent-native.com/docs/_agent-native/builder/connect",
      );
    });

    it("uses a Builder-accepted gateway callback for preview-host cli-auth redirects", () => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      setOnlyBuilderAppUrl("https://agent-workspace.builder.io");
      process.env.WORKSPACE_GATEWAY_URL = "https://agent-workspace.builder.io";
      process.env.APP_BASE_PATH = "/dispatch";

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host":
          "940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
        "x-forwarded-proto": "https",
      });

      const previewOrigin = getBuilderBrowserOriginForEvent(event);
      const callbackOrigin = getBuilderCliAuthCallbackOriginForEvent(event);
      const cliAuthUrl = buildBuilderCliAuthUrl(
        callbackOrigin,
        signBuilderCallbackState("alice@example.com"),
        { previewOrigin },
      );
      const parsed = new URL(cliAuthUrl);

      expect(callbackOrigin).toBe("https://agent-workspace.builder.io");
      const redirectUrl = parsed.searchParams.get("redirect_url");
      expect(redirectUrl).toContain(
        "https://agent-workspace.builder.io/dispatch/_agent-native/builder/callback",
      );
      expect(new URL(redirectUrl!).origin).toBe(
        "https://agent-workspace.builder.io",
      );
      expect(new URL(redirectUrl!).searchParams.get("_an_opener")).toBe(
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
      );
      expect(parsed.searchParams.get("preview_url")).toBe(
        "https://agent-workspace.builder.io/dispatch",
      );
    });

    it("keeps Builder preview connect URLs on the preview deployment in workspace mode", () => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      clearBuilderOriginEnv();
      process.env.WORKSPACE_GATEWAY_URL = "https://agent-workspace.builder.io";
      process.env.APP_BASE_PATH = "/dispatch";

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host":
          "940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz/dispatch/_agent-native/builder/connect",
      );
    });

    it("uses Fusion's public preview origin instead of a loopback gateway for Builder connect", () => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      clearBuilderOriginEnv();
      process.env.WORKSPACE_GATEWAY_URL = "http://127.0.0.1:8080";
      process.env.FUSION_ENV_ORIGIN =
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz";
      process.env.APP_BASE_PATH = "/dispatch";

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host": "127.0.0.1:8080",
        "x-forwarded-proto": "http",
      });

      expect(getBuilderBrowserOriginForEvent(event)).toBe(
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
      );
      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz/dispatch/_agent-native/builder/connect",
      );
    });

    it("derives the relay requestOrigin from x-forwarded-host so verification passes behind the preview proxy", () => {
      process.env.NODE_ENV = "production";
      process.env[BUILDER_RELAY_SECRET_ENV] =
        "builder-relay-secret-example-at-least-32-characters";

      const previewOrigin = "https://preview-example.builderio.xyz";

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8094",
        "x-forwarded-host": "preview-example.builderio.xyz",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderBrowserOriginForEvent(event)).toBe(previewOrigin);

      const now = Date.UTC(2026, 6, 14, 18, 0, 0);
      const relay = signBuilderPreviewRelayState({
        ownerEmail: "owner@example.com",
        targetOrigin: previewOrigin,
        basePath: "/clips",
        now,
      });
      const credentials: BuilderRelayCredentials = {
        privateKey: "private-key-example",
        publicKey: "public-key-example",
        userId: "user-example",
        orgName: "Example Organization",
        orgKind: "space",
        subscription: null,
        subscriptionLevel: null,
        subscriptionName: null,
        isEnterprise: null,
        isFreeAccount: null,
      };
      const request = createBuilderRelayRequest(relay.state, credentials, {
        now,
      });
      const relayHeaders = {
        timestamp: request.headers[BUILDER_RELAY_TIMESTAMP_HEADER],
        flowId: request.headers[BUILDER_RELAY_FLOW_HEADER],
        signature: request.headers[BUILDER_RELAY_SIGNATURE_HEADER],
      };

      expect(
        verifyBuilderRelayRequest({
          body: request.body,
          ...relayHeaders,
          requestOrigin: getBuilderBrowserOriginForEvent(event),
          requestBasePath: "/clips",
          now,
        }),
      ).not.toBeNull();

      expect(
        verifyBuilderRelayRequest({
          body: request.body,
          ...relayHeaders,
          requestOrigin: "http://127.0.0.1:8094",
          requestBasePath: "/clips",
          now,
        }),
      ).toBeNull();
    });

    it("uses the immutable Netlify deploy URL as the relay destination", () => {
      process.env.AGENT_NATIVE_BUILD_ID = "6a62ed72f518f00008436fa3";
      process.env.SITE_NAME = "agent-native-content";

      expect(
        resolveBuilderPreviewRelayTargetOrigin(
          "https://deploy-preview-2382--agent-native-content.netlify.app",
        ),
      ).toBe(
        "https://6a62ed72f518f00008436fa3--agent-native-content.netlify.app",
      );
    });

    it("rejects an immutable Netlify deploy URL for a different site", () => {
      process.env.AGENT_NATIVE_BUILD_ID = "6a62ed72f518f00008436fa3";
      process.env.SITE_NAME = "different-site";
      const previewOrigin =
        "https://deploy-preview-2382--agent-native-content.netlify.app";

      expect(resolveBuilderPreviewRelayTargetOrigin(previewOrigin)).toBe(
        previewOrigin,
      );
    });

    it("leaves non-Netlify preview origins unchanged", () => {
      process.env.AGENT_NATIVE_BUILD_ID = "6a62ed72f518f00008436fa3";
      process.env.SITE_NAME = "agent-native-content";
      const previewOrigin = "https://preview-example.builderio.xyz";

      expect(resolveBuilderPreviewRelayTargetOrigin(previewOrigin)).toBe(
        previewOrigin,
      );
    });

    it("keeps the visible preview opener separate from the immutable relay target", () => {
      expect(
        resolveBuilderPreviewRelayParentOrigin({
          openerOrigin:
            "https://deploy-preview-2382--agent-native-content.netlify.app",
          targetOrigin:
            "https://6a62ed72f518f00008436fa3--agent-native-content.netlify.app",
        }),
      ).toBe("https://deploy-preview-2382--agent-native-content.netlify.app");
    });

    it("falls back to the signed relay target for an unsafe opener", () => {
      const targetOrigin =
        "https://6a62ed72f518f00008436fa3--agent-native-content.netlify.app";
      expect(
        resolveBuilderPreviewRelayParentOrigin({
          openerOrigin: "https://attacker.example",
          targetOrigin,
        }),
      ).toBe(targetOrigin);
    });

    it("rejects an unsigned Netlify opener for a different site", () => {
      const targetOrigin =
        "https://6a62ed72f518f00008436fa3--agent-native-content.netlify.app";
      expect(
        resolveBuilderPreviewRelayParentOrigin({
          openerOrigin:
            "https://deploy-preview-2382--attacker-site.netlify.app",
          targetOrigin,
        }),
      ).toBe(targetOrigin);
    });

    it("returns users to the preview opener after a gateway callback", () => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      setOnlyBuilderAppUrl("https://agent-workspace.builder.io");
      process.env.WORKSPACE_GATEWAY_URL = "https://agent-workspace.builder.io";
      process.env.APP_BASE_PATH = "/dispatch";

      const event = createBuilderBrowserEvent({
        "x-forwarded-host": "agent-workspace.builder.io",
        "x-forwarded-proto": "https",
      });

      expect(
        resolveBuilderCallbackReturnUrl({
          event,
          openerOrigin:
            "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
          previewUrl: "https://agent-workspace.builder.io/dispatch",
        }),
      ).toBe(
        "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz/dispatch",
      );
    });

    it("falls back to the configured public origin for untrusted hosts", () => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      clearBuilderOriginEnv();
      process.env.WORKSPACE_GATEWAY_URL = "https://agent-workspace.builder.io";

      const event = createBuilderBrowserEvent({
        "x-forwarded-host": "attacker.example",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderBrowserStatusForEvent(event).connectUrl).toBe(
        "https://agent-workspace.builder.io/_agent-native/builder/connect",
      );
    });

    it("uses the app's localhost origin for cli-auth when reached via a tunnel Builder rejects (local dev)", () => {
      delete process.env.NODE_ENV;
      process.env.PORT = "8080";
      clearBuilderOriginEnv();

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host": "alice.builderio.xyz",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "http://localhost:8080",
      );
    });

    it("does not use the localhost cli-auth fallback in production", () => {
      process.env.NODE_ENV = "production";
      process.env.PORT = "8080";
      clearBuilderOriginEnv();

      const event = createBuilderBrowserEvent({
        host: "127.0.0.1:8080",
        "x-forwarded-host": "alice.builderio.xyz",
        "x-forwarded-proto": "https",
      });

      expect(getBuilderCliAuthCallbackOriginForEvent(event)).toBe(
        "https://alice.builderio.xyz",
      );
    });
  });

  describe("Builder branch project configuration", () => {
    beforeEach(() => {
      resolverMocks.getSetting.mockReset();
      resolverMocks.getRequestOrgId.mockReset();
      resolverMocks.getRequestUserEmail.mockReset();
      resolverMocks.resolveSecret.mockReset();
      resolverMocks.getSetting.mockResolvedValue(null);
      resolverMocks.getRequestOrgId.mockReturnValue(undefined);
      resolverMocks.getRequestUserEmail.mockReturnValue(undefined);
      resolverMocks.resolveSecret.mockResolvedValue(null);
    });

    it("does not default to a workspace-specific project id", () => {
      delete process.env.DISPATCH_BUILDER_PROJECT_ID;
      delete process.env.BUILDER_BRANCH_PROJECT_ID;
      delete process.env.BUILDER_PROJECT_ID;
      process.env.ENABLE_BUILDER = "true";

      expect(getBuilderBranchProjectId()).toBe("");
      expect(isBuilderBranchingEnabled()).toBe(false);
    });

    it("enables branch creation when a project id is explicitly configured", () => {
      delete process.env.DISPATCH_BUILDER_PROJECT_ID;
      delete process.env.BUILDER_PROJECT_ID;
      process.env.BUILDER_BRANCH_PROJECT_ID = " project-123 ";

      expect(getBuilderBranchProjectId()).toBe("project-123");
      expect(isBuilderBranchingEnabled()).toBe(true);
    });

    it("uses the org-scoped Dispatch setting before env or secret fallbacks", async () => {
      resolverMocks.getRequestOrgId.mockReturnValue("org-123");
      resolverMocks.getSetting.mockResolvedValue({
        builderProjectId: " dispatch-project ",
      });
      process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";

      await expect(resolveBuilderBranchProjectId()).resolves.toBe(
        "dispatch-project",
      );
      expect(resolverMocks.getSetting).toHaveBeenCalledWith(
        "dispatch-app-creation-settings:org:org-123",
      );
      expect(resolverMocks.resolveSecret).not.toHaveBeenCalled();
    });

    it("uses the authenticated user-scoped Dispatch setting without an org", async () => {
      resolverMocks.getRequestUserEmail.mockReturnValue("user@example.test");
      resolverMocks.getSetting.mockResolvedValue({
        builderProjectId: "user-project",
      });

      await expect(resolveBuilderBranchProjectId()).resolves.toBe(
        "user-project",
      );
      expect(resolverMocks.getSetting).toHaveBeenCalledWith(
        "dispatch-app-creation-settings:user:user@example.test",
      );
    });

    it("treats an explicit null or empty Dispatch project as disabled", async () => {
      resolverMocks.getRequestOrgId.mockReturnValue("org-123");
      process.env.BUILDER_BRANCH_PROJECT_ID = "stale-env-project";
      resolverMocks.resolveSecret.mockResolvedValue("stale-secret-project");

      resolverMocks.getSetting.mockResolvedValue({ builderProjectId: null });
      await expect(resolveBuilderBranchProjectId()).resolves.toBe("");

      resolverMocks.getSetting.mockResolvedValue({ builderProjectId: "  " });
      await expect(resolveBuilderBranchProjectId()).resolves.toBe("");
      expect(resolverMocks.resolveSecret).not.toHaveBeenCalled();
    });

    it("fails closed when the scoped Dispatch setting cannot be read", async () => {
      resolverMocks.getRequestOrgId.mockReturnValue("org-123");
      resolverMocks.getSetting.mockRejectedValue(new Error("settings down"));
      process.env.BUILDER_BRANCH_PROJECT_ID = "stale-env-project";
      resolverMocks.resolveSecret.mockResolvedValue("stale-secret-project");

      await expect(resolveBuilderBranchProjectId()).resolves.toBe("");
      expect(resolverMocks.resolveSecret).not.toHaveBeenCalled();
    });

    describe("host-bound project", () => {
      afterEach(() => registerBuilderBranchProject(null));

      it("takes the project the host names over Dispatch and env settings", async () => {
        resolverMocks.getRequestOrgId.mockReturnValue("org-123");
        resolverMocks.getSetting.mockResolvedValue({
          builderProjectId: "dispatch-project",
        });
        process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";
        registerBuilderBranchProject(async () => " host-project ");

        await expect(resolveBuilderHandoffProjectId()).resolves.toBe(
          "host-project",
        );
        expect(resolverMocks.getSetting).not.toHaveBeenCalled();
      });

      it("leaves the deployment's project for everything but the handoff", async () => {
        process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";
        registerBuilderBranchProject(async () => "host-project");

        await expect(resolveBuilderBranchProjectId()).resolves.toBe(
          "env-project",
        );
      });

      it("falls back to the usual lookups when the host names none", async () => {
        process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";
        registerBuilderBranchProject(() => undefined);

        await expect(resolveBuilderHandoffProjectId()).resolves.toBe(
          "env-project",
        );
      });

      it("fails closed when the host cannot name a project", async () => {
        process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";
        registerBuilderBranchProject(async () => {
          throw new Error("no access");
        });

        await expect(resolveBuilderHandoffProjectId()).resolves.toBe("");
      });
    });

    it("keeps legacy fallbacks when no scoped Dispatch row exists", async () => {
      resolverMocks.getRequestOrgId.mockReturnValue("org-123");
      resolverMocks.resolveSecret.mockImplementation(async (key: string) =>
        key === "BUILDER_BRANCH_PROJECT_ID" ? " secret-project " : null,
      );

      await expect(resolveBuilderBranchProjectId()).resolves.toBe(
        "secret-project",
      );
      expect(resolverMocks.getSetting).toHaveBeenCalledWith(
        "dispatch-app-creation-settings:org:org-123",
      );
      expect(resolverMocks.resolveSecret).toHaveBeenCalledWith(
        "DISPATCH_BUILDER_PROJECT_ID",
      );
      expect(resolverMocks.resolveSecret).toHaveBeenCalledWith(
        "BUILDER_BRANCH_PROJECT_ID",
      );
    });

    it("keeps the env fallback when the request has no org or user context", async () => {
      process.env.BUILDER_BRANCH_PROJECT_ID = "env-project";

      await expect(resolveBuilderBranchProjectId()).resolves.toBe(
        "env-project",
      );
      expect(resolverMocks.getSetting).not.toHaveBeenCalled();
    });
  });

  describe("runBuilderAgent", () => {
    it("requires an explicit Builder project id", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";

      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          userEmail: "dispatch+slack@integration.local",
        }),
      ).rejects.toThrow("Builder project ID is not configured");
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("returns a client-visible error when legacy credentials lack a public key", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "";
      process.env.BUILDER_USER_ID = "builder-user-123";

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "dispatch+slack@integration.local",
        }),
      ).rejects.toMatchObject({
        actionContractError: true,
        errorCode: "builder_legacy_public_key_required",
        message:
          "Builder legacy credentials require BUILDER_PUBLIC_KEY for this request.",
        statusCode: 400,
      });
    });

    // A rejected credential is not a transient outage. Without a typed code,
    // callers see a plain Error and tell the user to retry something that
    // cannot succeed until they reconnect.
    it("raises a reconnectable error when Builder rejects the credential", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      );

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "brent@builder.io",
        }),
      ).rejects.toMatchObject({
        actionContractError: true,
        errorCode: "builder_not_connected",
        message: "Unauthorized",
      });
    });

    // 403 is Space membership, not a bad credential. Reconnect is the wrong
    // advice, so it must stay an ordinary error.
    it("keeps a membership rejection as an ordinary error", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Not a member" }), {
            status: 403,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      );

      const error = await runBuilderAgent({
        prompt: "Create an app",
        projectId: "project-123",
        userEmail: "brent@builder.io",
      }).catch((err: unknown) => err);

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toHaveProperty("actionContractError");
    });

    // Builder's own error text rarely names the status, so callers that
    // report what Builder answered need it on the error itself.
    it.each([
      [401, "Unauthorized"],
      [403, "Not a member"],
      [404, "No such project"],
      [429, "Slow down"],
      [500, "Something broke"],
    ])(
      "carries Builder's %i status on the error, whatever its text says",
      async (status, text) => {
        process.env.BUILDER_PRIVATE_KEY = "bpk-test";
        process.env.BUILDER_PUBLIC_KEY = "pub-test";
        process.env.BUILDER_USER_ID = "builder-user-123";
        process.env.BUILDER_API_HOST = "https://api.test.builder.io";

        // A 403 or 404 is asked again as the connected user, so each call
        // needs a body of its own to read.
        vi.stubGlobal(
          "fetch",
          vi.fn().mockImplementation(
            async () =>
              new Response(JSON.stringify({ error: text }), {
                status,
                headers: { "Content-Type": "application/json" },
              }),
          ),
        );

        const error = await runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "brent@builder.io",
        }).catch((err: unknown) => err);

        expect(error).toMatchObject({ message: text, builderStatus: status });
        // Only a 401 is the reconnectable contract error.
        expect("actionContractError" in (error as object)).toBe(status === 401);
      },
    );

    it("attributes the branch to the requesting user, not the connected credential", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            branchName: "qa-branch",
            projectId: "project-123",
            url: "https://builder.io/app/projects/project-123/branch/qa-branch",
            status: "processing",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      await runBuilderAgent({
        prompt: "Create an app",
        projectId: "project-123",
        userEmail: "brent@builder.io",
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(body.userEmail).toBe("brent@builder.io");
      expect(body.userId).toBeUndefined();
    });

    it("includes staged chat context in Builder's userPrompt", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            branchName: "qa-branch",
            projectId: "project-123",
            url: "https://builder.io/app/projects/project-123/branch/qa-branch",
            status: "processing",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      await runBuilderAgent({
        prompt: "Add an organization filter",
        context:
          "## Dashboard: Customer Credit Usage Review\nDashboard id: dash-123",
        projectId: "project-123",
        userEmail: "brent@builder.io",
      });

      const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(body.userMessage).toEqual({
        userPrompt:
          "Add an organization filter\n\n<context>\n## Dashboard: Customer Credit Usage Review\nDashboard id: dash-123\n</context>",
      });
      expect(body.context).toBeUndefined();
    });

    it("rejects malformed or oversized staged context", () => {
      expect(() => normalizeBuilderAgentContext(42)).toThrow(
        "context must be a string",
      );
      expect(() =>
        buildBuilderAgentUserPrompt("Update the dashboard", "x".repeat(32_001)),
      ).toThrow("context must be 32000 characters or fewer");
    });

    it("forwards upload and URL attachments in the user message", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            branchName: "qa-branch",
            projectId: "project-123",
            url: "https://builder.io/app/projects/project-123/branch/qa-branch",
            status: "processing",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);
      const attachments = [
        {
          type: "upload" as const,
          contentType: "text/plain" as const,
          name: "notes.txt",
          dataUrl: "",
          text: "Read these notes",
          id: "file-notes",
        },
        { type: "url" as const, value: "https://example.com/spec" },
      ];

      await runBuilderAgent({
        prompt: "Use the attached requirements",
        attachments,
        projectId: "project-123",
        userEmail: "brent@builder.io",
      });

      const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(body.userMessage).toEqual({
        userPrompt: "Use the attached requirements",
        attachments: [
          {
            ...attachments[0],
            size: Buffer.byteLength("Read these notes", "utf8"),
          },
          attachments[1],
        ],
      });
    });

    it("accepts image, PDF, JSON, and text attachment formats", () => {
      expect(
        normalizeBuilderAgentAttachments([
          {
            type: "upload",
            contentType: "image/png",
            name: "preview.png",
            dataUrl: "data:image/png;charset=binary;base64,ZmFrZQ==",
            id: "file-image",
          },
          {
            type: "upload",
            contentType: "application/pdf",
            name: "requirements.pdf",
            dataUrl: "data:application/pdf;base64,ZmFrZQ==",
            id: "file-pdf",
          },
          {
            type: "upload",
            contentType: "application/json",
            name: "config.json",
            dataUrl: "",
            text: '{"enabled":true}',
            id: "file-json",
          },
        ]),
      ).toHaveLength(3);
    });

    it("validates supported attachment content", () => {
      expect(() =>
        normalizeBuilderAgentAttachments([
          {
            type: "upload",
            contentType: "application/octet-stream" as never,
            name: "data.bin",
            dataUrl: "",
            id: "file-bin",
          },
        ]),
      ).toThrow("Unsupported Builder attachment content type");
    });

    it("derives each upload's byte size on the server", () => {
      const text = "“Curly” – quotes";
      const sizes = normalizeBuilderAgentAttachments([
        {
          type: "upload",
          contentType: "text/plain",
          name: "notes.md",
          dataUrl: "",
          text,
          id: "file-text",
        },
        {
          type: "upload",
          contentType: "application/pdf",
          name: "spec.pdf",
          dataUrl: "data:application/pdf;base64,ZmFrZQ==",
          id: "file-pdf",
        },
      ])?.map((attachment) =>
        attachment.type === "upload" ? attachment.size : null,
      );

      expect(sizes).toEqual([Buffer.byteLength(text, "utf8"), 4]);
    });

    it("rejects invalid attachments with a typed error", () => {
      expect(() =>
        normalizeBuilderAgentAttachments([
          {
            type: "upload",
            contentType: "application/pdf",
            name: "spec.pdf",
            dataUrl: "data:image/png;base64,ZmFrZQ==",
            id: "file-pdf",
          },
        ]),
      ).toThrow(ActionContractError);
      expect(() =>
        normalizeBuilderAgentAttachments([
          { type: "url", value: "ftp://example.test/a.txt" },
        ]),
      ).toThrow(ActionContractError);
      for (const data of ["@@@@", "ab=c", "abcde", "ab="]) {
        expect(() =>
          normalizeBuilderAgentAttachments([
            {
              type: "upload",
              contentType: "application/pdf",
              name: "spec.pdf",
              dataUrl: `data:application/pdf;base64,${data}`,
              id: "file-pdf",
            },
          ]),
        ).toThrow(ActionContractError);
      }
    });

    it("omits attachments when none are supplied", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            branchName: "qa-branch",
            projectId: "project-123",
            url: "https://builder.io/app/projects/project-123/branch/qa-branch",
            status: "processing",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      await runBuilderAgent({
        prompt: "Create an app",
        projectId: "project-123",
        userEmail: "brent@builder.io",
      });

      const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(body.userMessage).toEqual({ userPrompt: "Create an app" });
    });

    it("bounds a stalled agent run instead of leaving the MCP request hanging", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      const fetchSpy = vi
        .fn()
        .mockRejectedValue(
          new DOMException("request timed out", "TimeoutError"),
        );
      vi.stubGlobal("fetch", fetchSpy);

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "brent@builder.io",
        }),
      ).rejects.toThrow("Builder agent run timed out after 30000ms");
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(URL),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    it("falls back to the credential user when the caller email is not a Space member", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: "User not found" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              branchName: "qa-branch",
              projectId: "project-123",
              url: "https://builder.io/app/projects/project-123/branch/qa-branch",
              status: "processing",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      vi.stubGlobal("fetch", fetchSpy);

      const result = await runBuilderAgent({
        prompt: "Create an app",
        projectId: "project-123",
        userEmail: "dispatch+slack@integration.local",
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const first = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(first.userEmail).toBe("dispatch+slack@integration.local");
      const second = JSON.parse(fetchSpy.mock.calls[1][1].body);
      expect(second.userId).toBe("builder-user-123");
      expect(second.userEmail).toBeUndefined();
      expect(result.branchName).toBe("qa-branch");
    });

    it.each([400, 401, 422])(
      "falls back to the credential user when Builder answers %i for an unknown email",
      async (status) => {
        process.env.BUILDER_PRIVATE_KEY = "bpk-test";
        process.env.BUILDER_PUBLIC_KEY = "pub-test";
        process.env.BUILDER_USER_ID = "builder-user-123";
        process.env.BUILDER_API_HOST = "https://api.test.builder.io";

        const fetchSpy = vi
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                error: "User not found for the provided email",
              }),
              { status, headers: { "Content-Type": "application/json" } },
            ),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                branchName: "qa-branch",
                projectId: "project-123",
                url: "https://builder.io/app/projects/project-123/branch/qa-branch",
                status: "processing",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        vi.stubGlobal("fetch", fetchSpy);

        const result = await runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "qa-fleet@builder.io",
        });

        expect(fetchSpy).toHaveBeenCalledTimes(2);
        const second = JSON.parse(fetchSpy.mock.calls[1][1].body);
        expect(second.userId).toBe("builder-user-123");
        expect(second.userEmail).toBeUndefined();
        expect(result.branchName).toBe("qa-branch");
      },
    );

    it("reports a typed membership failure when the email is unknown and no credential user exists", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      delete process.env.BUILDER_USER_ID;
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              error: "User not found for the provided email",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "qa-fleet@builder.io",
        }),
      ).rejects.toMatchObject({
        errorCode: "builder_space_membership_required",
      });
    });

    it("does not blame the requester when the fallback user is also unknown", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";
      const fetchSpy = vi.fn().mockImplementation(
        async () =>
          new Response(JSON.stringify({ error: "User not found" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          }),
      );
      vi.stubGlobal("fetch", fetchSpy);

      const error = await runBuilderAgent({
        prompt: "Create an app",
        projectId: "project-123",
        userEmail: "qa-fleet@builder.io",
      }).then(
        () => null,
        (failure: unknown) => failure,
      );
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toMatchObject({
        errorCode: "builder_space_membership_required",
      });
      expect(String(error)).toContain("User not found");
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it("rejects a blank branchName from Builder instead of returning an unusable run", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              branchName: " ",
              projectId: "project-123",
              url: "https://builder.io/app/projects/project-123/branch/qa",
              status: "processing",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "dispatch+slack@integration.local",
        }),
      ).rejects.toThrow("Builder agent run returned a blank branchName");
    });

    it("rejects a malformed Builder branch URL instead of returning it", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              branchName: "qa-branch",
              projectId: "project-123",
              url: "not a url",
              status: "processing",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "dispatch+slack@integration.local",
        }),
      ).rejects.toThrow("Builder agent run returned a malformed url");
    });

    it("rejects a non-Builder branch URL instead of returning it", async () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_USER_ID = "builder-user-123";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              branchName: "qa-branch",
              projectId: "project-123",
              url: "https://example.com/branch",
              status: "processing",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await expect(
        runBuilderAgent({
          prompt: "Create an app",
          projectId: "project-123",
          userEmail: "dispatch+slack@integration.local",
        }),
      ).rejects.toThrow("Builder agent run returned a non-Builder url");
    });
  });

  describe("Builder project API", () => {
    beforeEach(() => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-test";
      process.env.BUILDER_PUBLIC_KEY = "pub-test";
      process.env.BUILDER_API_HOST = "https://api.test.builder.io";
      process.env.BUILDER_APP_HOST = "https://builder.io";
    });

    it("creates a project from the default template", async () => {
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "success",
            project: {
              id: "project-123",
              name: "Agent-Native Workspace",
              repoUrl:
                "https://github.com/BuilderIO/builder-agent-native-workspace",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      const result = await createBuilderProject({
        name: "Agent-Native Workspace",
      });

      expect(result).toEqual({
        projectId: "project-123",
        name: "Agent-Native Workspace",
        repoUrl: "https://github.com/BuilderIO/builder-agent-native-workspace",
        browserUrl: "https://builder.io/app/projects/project-123",
        created: true,
      });
      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
        "https://api.test.builder.io/projects/create?apiKey=pub-test",
      );
      expect(JSON.parse(fetchSpy.mock.calls[0]?.[1].body)).toEqual({
        source: {
          kind: "template",
          templateId: "agent-native-starter",
        },
        name: "Agent-Native Workspace",
      });
    });

    it("finds a project connected to a repository through the deprecated API", async () => {
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            projects: [
              {
                id: "project-123",
                name: "Agent-Native Workspace",
                repoUrl:
                  "https://github.com/BuilderIO/builder-agent-native-workspace.git",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      await expect(
        findBuilderProjectForRepo({
          repoUrl:
            "https://github.com/BuilderIO/builder-agent-native-workspace",
        }),
      ).resolves.toMatchObject({
        projectId: "project-123",
        created: false,
      });
      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
        "https://api.test.builder.io/projects?apiKey=pub-test&includeHidden=true",
      );
    });

    it("creates a repository-backed project through the deprecated ensure API", async () => {
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ projects: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              project: {
                id: "project-created",
                name: "Agent-Native Workspace",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      vi.stubGlobal("fetch", fetchSpy);

      const result = await ensureBuilderProject({
        name: "Agent-Native Workspace",
        repoUrl: "https://github.com/BuilderIO/legacy-workspace",
      });

      expect(result).toMatchObject({
        projectId: "project-created",
        repoUrl: "https://github.com/BuilderIO/legacy-workspace",
        created: true,
      });
      expect(JSON.parse(fetchSpy.mock.calls[1]?.[1].body)).toEqual({
        source: {
          kind: "repo",
          repoUrl: "https://github.com/BuilderIO/legacy-workspace",
        },
        name: "Agent-Native Workspace",
      });
    });
  });
});

describe("getBuilderWorkspaceUrl", () => {
  it("links a Builder-linked workspace to its page in Builder", () => {
    vi.stubEnv("BUILDER_APP_HOST", "https://builder.io/");
    expect(
      getBuilderWorkspaceUrl({ BUILDER_WORKSPACE_PROJECT_ID: " ws 1 " }),
    ).toBe("https://builder.io/app/workspaces/ws%201");
    vi.unstubAllEnvs();
  });

  it("is null when the workspace is not linked to Builder", () => {
    expect(getBuilderWorkspaceUrl({})).toBeNull();
  });
});

describe("Builder callback pages", () => {
  const closingTag = "</script><script>window.ran=1</script>\u2028";

  function inlineScripts(html: string): string[] {
    return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
      (match) => match[1],
    );
  }

  it("keeps a caller-supplied attempt id inside its script", () => {
    for (const html of [
      createBuilderBrowserCallbackErrorPage(closingTag, {
        attemptId: closingTag,
        code: closingTag,
      }),
      createBuilderBrowserCallbackPage(
        `https://app.example.test/?q="${closingTag}`,
        { attemptId: closingTag },
      ),
    ]) {
      expect(html).not.toContain("<script>window.ran");
      for (const script of inlineScripts(html)) {
        expect(script).not.toContain("</");
        expect(script).not.toContain("\u2028");
      }
    }
  });
});
