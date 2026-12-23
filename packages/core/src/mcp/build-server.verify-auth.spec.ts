import { H3Event } from "h3";
import * as jose from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./builtin-tools.js", () => ({ getBuiltinCrossAppTools: () => ({}) }));

const touchTokenUsedMock = vi.fn(async () => {});
const lookupConnectTokenOrgMock = vi.fn();
const resolveA2AOrganizationCredentialsByDomainMock = vi.fn();
const resolveA2AOrganizationMetadataByDomainMock = vi.fn();
const resolveA2AOrganizationMetadataByIdMock = vi.fn();
const isOrgMemberForA2AMock = vi.fn();
const lookupOrgByDomainMock = vi.fn();
const resolveOrgIdForEmailMock = vi.fn();
vi.mock("./connect-store.js", () => ({
  MCP_CONNECT_SCOPE: "mcp-connect",
  MCP_CONNECT_OAUTH_CLIENT_ID: "agent-native-connect",
  touchTokenUsed: (...a: any[]) => touchTokenUsedMock(...a),
  lookupConnectTokenOrg: (...a: any[]) => lookupConnectTokenOrgMock(...a),
}));
vi.mock("../org/context.js", () => ({
  resolveA2AOrganizationCredentialsByDomain: (...a: any[]) =>
    resolveA2AOrganizationCredentialsByDomainMock(...a),
  resolveA2AOrganizationMetadataByDomain: (...a: any[]) =>
    resolveA2AOrganizationMetadataByDomainMock(...a),
  resolveA2AOrganizationMetadataById: (...a: any[]) =>
    resolveA2AOrganizationMetadataByIdMock(...a),
  lookupOrgByDomain: (...a: any[]) => lookupOrgByDomainMock(...a),
  resolveOrgIdForEmail: (...a: any[]) => resolveOrgIdForEmailMock(...a),
}));
vi.mock("../org/membership.js", () => ({
  isOrgMemberForA2A: (...a: any[]) => isOrgMemberForA2AMock(...a),
}));
const checkCredentialOrgMembershipMock = vi.fn(async () => "member");
const checkCredentialEmailRetirementMock = vi.fn(async () => "current");
vi.mock("./credential-membership.js", () => ({
  checkCredentialOrgMembership: (...a: any[]) =>
    checkCredentialOrgMembershipMock(...a),
  checkCredentialEmailRetirement: (...a: any[]) =>
    checkCredentialEmailRetirementMock(...a),
}));

const recordOAuthClientActivityMock = vi.fn(async (_activity: unknown) => {});
const getOAuthGrantStandingMock = vi.fn(async (_grant: unknown) => "active");
vi.mock("./oauth-store.js", async (importActual) => ({
  ...(await importActual<typeof import("./oauth-store.js")>()),
  getOAuthGrantStanding: (grant: unknown) => getOAuthGrantStandingMock(grant),
  recordOAuthClientActivity: (activity: unknown) =>
    recordOAuthClientActivityMock(activity),
}));

const isLoopbackRequestMock = vi.fn(
  (event: H3Event) => (event as { loopback?: boolean }).loopback === true,
);
vi.mock("../server/request-origin.js", async (importActual) => ({
  ...(await importActual<typeof import("../server/request-origin.js")>()),
  isSameOriginRequest: () => true,
}));
vi.mock("../server/loopback.js", async (importActual) => ({
  ...(await importActual<typeof import("../server/loopback.js")>()),
  isLoopbackRequest: (event: H3Event) => isLoopbackRequestMock(event),
}));

const evaluateServicePrincipalMock = vi.fn();
const recordServicePrincipalDenialMock = vi.fn();
vi.mock("../org/service-principal-policy.js", async (importActual) => ({
  ...(await importActual<
    typeof import("../org/service-principal-policy.js")
  >()),
  evaluateServicePrincipal: (...a: any[]) => evaluateServicePrincipalMock(...a),
}));
vi.mock("../org/service-principal-guard.js", async (importActual) => ({
  ...(await importActual<typeof import("../org/service-principal-guard.js")>()),
  recordServicePrincipalDenial: (...a: any[]) =>
    recordServicePrincipalDenialMock(...a),
}));

const {
  McpIdentityVerificationUnavailableError,
  McpIdentityVerificationRefusedError,
  hasVerifiedMcpUserIdentity,
  resolveMcpIdentityOrgId,
  verifyAuth,
} = await import("./build-server.js");
const { hasMcpOAuthScope, signMcpOAuthAccessToken } =
  await import("./oauth-token.js");
const { getMcpOAuthBearerSession } = await import("../server/auth.js");
const { isCredentialMembershipUnavailable } =
  await import("../server/credential-membership-unavailable.js");

const SECRET = "verify-auth-secret";

async function sign(
  claims: Record<string, unknown>,
  secret = SECRET,
  options: { audience?: string } = {},
): Promise<string> {
  const jwt = new jose.SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h");
  if (options.audience) jwt.setAudience(options.audience);
  return jwt.sign(new TextEncoder().encode(secret));
}

function signedIssuedAtMs(token: string): number {
  const issuedAt = jose.decodeJwt(token).iat;
  if (typeof issuedAt !== "number") throw new Error("Test token has no iat");
  return issuedAt * 1000;
}

describe("verifyAuth — connect-token revoke check", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    evaluateServicePrincipalMock.mockImplementation(async (email: string) =>
      /^svc-.+@service\./.test(email)
        ? { status: "ungoverned", orgId: "org_123", serviceName: "ci" }
        : { status: "not-service" },
    );
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    isOrgMemberForA2AMock.mockResolvedValue(true);
    lookupOrgByDomainMock.mockResolvedValue({ status: "not-found" });
    resolveOrgIdForEmailMock.mockResolvedValue(null);
    process.env.A2A_SECRET = SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
    delete process.env.AGENT_NATIVE_OWNER_EMAIL;
  });
  afterEach(() => {
    delete process.env.A2A_SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.AGENT_NATIVE_OWNER_EMAIL;
  });

  it("does NOT query the revoke store for an ordinary A2A JWT (hot path untouched)", async () => {
    const token = await sign({ sub: "a@example.com" });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("a@example.com");
    expect(res.callerContext).toEqual({
      credentialKind: "a2a-deployment",
      firstPartyMcp: false,
      principal: { kind: "asserted-user", email: "a@example.com" },
      organization: {
        scope: { kind: "unresolved" },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: { valueMs: signedIssuedAtMs(token), source: "jwt-iat" },
      revocationAnchor: null,
    });
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it.each([
    [1_700_000_000.125, 1_700_000_000_125],
    [1_700_000_000.1255, 1_700_000_000_125.5],
    [1e20, null],
  ])(
    "preserves representable signed NumericDate iat %s",
    async (iat, expected) => {
      const token = await new jose.SignJWT({ sub: "a@example.com" })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt(iat)
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode(SECRET));
      const res = await verifyAuth(`Bearer ${token}`);
      expect(res.authed).toBe(true);
      expect(res.callerContext?.issuedAt).toEqual(
        expected === null ? null : { valueMs: expected, source: "jwt-iat" },
      );
    },
  );

  it("identifies a deployment-signed org-only caller as an organization", async () => {
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue({
      orgId: "org_123",
      orgDomain: null,
    });
    const token = await sign({ org_id: "org_123" });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.identity).toEqual({
      userEmail: undefined,
      identityAssurance: "organization",
      orgId: "org_123",
      orgDomain: undefined,
    });
    expect(res.callerContext).toMatchObject({
      credentialKind: "a2a-deployment",
      firstPartyMcp: false,
      principal: { kind: "organization" },
      organization: { scope: { kind: "identity", orgId: "org_123" } },
    });
  });

  it("accepts an audience-bound ordinary A2A JWT for this MCP endpoint", async () => {
    const resourceUrl = "https://assets.example.com/_agent-native/mcp";
    const token = await sign({ sub: "a@example.com" }, SECRET, {
      audience: resourceUrl,
    });

    const res = await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl });

    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("a@example.com");
  });

  it("does not accept issue-time claims from an arbitrary A2A user token", async () => {
    const resourceUrl = "https://assets.example.com/_agent-native/mcp";
    const token = await sign(
      {
        sub: "a@example.com",
        agent_native_mcp_credential_issued_at_ms: Date.now() - 60_000,
      },
      SECRET,
      { audience: resourceUrl },
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl });

    expect(res.authed).toBe(true);
    expect(res.identity).not.toHaveProperty("mcpCredentialIssuedAtMs");
  });

  it("rejects an ordinary A2A JWT whose audience targets another app", async () => {
    const token = await sign({ sub: "a@example.com" }, SECRET, {
      audience: "https://design.example.com/_agent-native/mcp",
    });

    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });

    expect(res).toEqual({ authed: false, refusal: "invalid" });
  });

  it("rejects an audience-bound ordinary A2A JWT when the resource URL is unknown", async () => {
    const token = await sign({ sub: "a@example.com" }, SECRET, {
      audience: "https://assets.example.com/_agent-native/mcp",
    });

    const res = await verifyAuth(`Bearer ${token}`);

    expect(res).toEqual({ authed: false, refusal: "invalid" });
  });

  it("accepts an org-secret A2A JWT without treating its subject as a user", async () => {
    process.env.A2A_SECRET = "different-global-secret";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
    });
    const token = await sign(
      { sub: "a@example.com", org_domain: "builder.io" },
      "org-a2a-secret",
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      allowDevOpen: false,
    });

    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: undefined,
      identityAssurance: "organization",
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    expect(res.callerContext).toEqual({
      credentialKind: "a2a-organization",
      firstPartyMcp: false,
      principal: { kind: "organization" },
      organization: {
        scope: { kind: "identity", orgId: "org-builder" },
        domain: { kind: "local-metadata", value: "builder.io" },
      },
      oauth: null,
      issuedAt: { valueMs: signedIssuedAtMs(token), source: "jwt-iat" },
      revocationAnchor: null,
    });
    expect(res.callerContext?.organization).toEqual({
      scope: { kind: "identity", orgId: "org-builder" },
      domain: { kind: "local-metadata", value: "builder.io" },
    });
    expect(res.callerContext?.oauth).toBeNull();
    expect(res.fullSurface).toBe(true);
    expect(resolveA2AOrganizationCredentialsByDomainMock).toHaveBeenCalledWith(
      "builder.io",
    );
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("preserves a same-secret connect subject after its stored JTI identity matches", async () => {
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: SECRET,
    });
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "alice@builder.io",
      orgId: "org-builder",
    });
    const token = await sign({
      sub: "alice@builder.io",
      scope: "mcp-connect",
      jti: "jti-same-secret",
      org_domain: "builder.io",
    });

    const res = await verifyAuth(`Bearer ${token}`);

    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "alice@builder.io",
      identityAssurance: "user",
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    expect(res.callerContext?.organization).toEqual({
      scope: { kind: "identity", orgId: "org-builder" },
      domain: { kind: "signed-claim", value: "builder.io" },
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-same-secret");
    expect(touchTokenUsedMock).toHaveBeenCalledWith("jti-same-secret");
  });

  it.each([
    {
      label: "unknown JTI",
      claims: {
        sub: "alice@builder.io",
        jti: "jti-unknown-same-secret",
      },
      stored: { status: "missing" as const },
      refusal: "unknown-connect-token",
    },
    {
      label: "different stored owner",
      claims: { sub: "alice@builder.io", jti: "jti-other-owner" },
      stored: {
        status: "found" as const,
        kind: "personal" as const,
        ownerEmail: "bob@builder.io",
        orgId: "org-builder",
      },
      refusal: "identity-mismatch",
    },
    {
      label: "different claimed organization",
      claims: {
        sub: "alice@builder.io",
        jti: "jti-other-org",
        org_id: "org-other",
      },
      stored: {
        status: "found" as const,
        kind: "personal" as const,
        ownerEmail: "alice@builder.io",
        orgId: "org-builder",
      },
      refusal: "identity-mismatch",
    },
  ])(
    "rejects a same-secret connect token with $label",
    async ({ claims, stored, refusal }) => {
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-builder",
        orgDomain: "builder.io",
        secret: SECRET,
      });
      lookupConnectTokenOrgMock.mockResolvedValue(stored);
      const token = await sign({
        ...claims,
        scope: "mcp-connect",
        org_domain: "builder.io",
      });

      const res = await verifyAuth(`Bearer ${token}`);

      expect(res).toEqual({ authed: false, refusal });
      expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
      expect(touchTokenUsedMock).not.toHaveBeenCalled();
    },
  );

  it("rejects a revoked same-secret connect token before checking membership", async () => {
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: SECRET,
    });
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "revoked" });
    const token = await sign({
      sub: "alice@builder.io",
      scope: "mcp-connect",
      jti: "jti-revoked-same-secret",
      org_domain: "builder.io",
    });

    const res = await verifyAuth(`Bearer ${token}`);

    expect(res).toEqual({ authed: false, refusal: "revoked" });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith(
      "jti-revoked-same-secret",
    );
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("still ignores the subject of an ordinary org token when secrets match", async () => {
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: SECRET,
    });
    const token = await sign({
      sub: "alice@builder.io",
      org_domain: "builder.io",
    });

    const res = await verifyAuth(`Bearer ${token}`);

    expect(res).toEqual({
      authed: true,
      identity: {
        userEmail: undefined,
        identityAssurance: "organization",
        orgId: "org-builder",
        orgDomain: "builder.io",
      },
      callerContext: {
        credentialKind: "a2a-organization",
        firstPartyMcp: false,
        principal: { kind: "organization" },
        organization: {
          scope: { kind: "identity", orgId: "org-builder" },
          domain: { kind: "local-metadata", value: "builder.io" },
        },
        oauth: null,
        issuedAt: { valueMs: signedIssuedAtMs(token), source: "jwt-iat" },
        revocationAnchor: null,
      },
      fullSurface: true,
      fullCatalog: false,
    });
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("ignores a forged subject on an org-secret token", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-evil",
      orgDomain: "evil.example",
      secret: "org-evil-secret",
    });
    const token = await sign(
      { sub: "alice@acme", org_domain: "evil.example", org_id: "org-evil" },
      "org-evil-secret",
    );

    const res = await verifyAuth(`Bearer ${token}`, "alice@acme");

    expect(res).toMatchObject({
      authed: true,
      identity: { orgId: "org-evil", orgDomain: "evil.example" },
    });
    expect(res.identity?.userEmail).toBeUndefined();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects org-secret tokens whose org_id differs from the verified domain org", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-evil",
      orgDomain: "evil.example",
      secret: "org-evil-secret",
    });
    const token = await sign(
      { sub: "alice@acme", org_domain: "evil.example", org_id: "org-acme" },
      "org-evil-secret",
    );

    const res = await verifyAuth(`Bearer ${token}`, "alice@acme");

    expect(res).toEqual({ authed: false, refusal: "invalid" });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it.each([
    "57014",
    "ECONNREFUSED",
    "EAI_AGAIN",
    "CONNECT_TIMEOUT",
    "ETIMEDOUT",
    "42501",
  ])(
    "preserves unavailable organization credential lookup instead of returning invalid auth: %s",
    async (code) => {
      process.env.A2A_SECRET = "different-global-secret";
      resolveA2AOrganizationCredentialsByDomainMock.mockRejectedValue(
        Object.assign(new Error("private database failure"), { code }),
      );
      const token = await sign(
        { sub: "alice@acme", org_domain: "evil.example" },
        "org-evil-secret",
      );

      const result = verifyAuth(`Bearer ${token}`, "alice@acme");
      if (code !== "42501")
        await expect(result).resolves.toEqual({
          authed: false,
          unavailable: true,
        });
      else
        await expect(result).rejects.toMatchObject({
          statusCode: 500,
          retryable: false,
          cause: expect.objectContaining({ code }),
        });
      expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    },
  );

  it("rejects identity-scoped SSO JWTs on the MCP endpoint", async () => {
    const token = await sign({
      sub: "a@example.com",
      scope: "identity",
      jti: "identity-jti",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("rejects unknown scoped JWTs on the MCP endpoint", async () => {
    const token = await sign({
      sub: "a@example.com",
      scope: "some-other-scope",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("accepts a connect-scoped token whose jti is not revoked", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "a@example.com",
      orgId: null,
    });
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-active",
      org_domain: "builder.io",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "a@example.com",
      identityAssurance: "user",
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: null,
      orgDomain: "builder.io",
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-active");
    expect(touchTokenUsedMock).toHaveBeenCalledWith("jti-active");
  });

  it("rejects a non-first-party connect token this app has no record of", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-unknown",
      org_domain: "builder.io",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "unknown-connect-token" });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
    expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
  });

  it("restores org scope for a legacy connect JWT from its stored token row", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: "org_legacy",
    });
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-legacy",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "ci@example.com",
      identityAssurance: "user",
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: "org_legacy",
      orgDomain: undefined,
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-legacy");
  });

  it("preserves Personal scope for a legacy connect JWT from its stored row", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: null,
    });
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-personal",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "ci@example.com",
      identityAssurance: "user",
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: null,
      orgDomain: undefined,
    });
    const issuedAtMs = signedIssuedAtMs(token);
    expect(res.callerContext).toEqual({
      credentialKind: "connect-legacy",
      firstPartyMcp: false,
      principal: { kind: "connect-subject", email: "ci@example.com" },
      organization: {
        scope: { kind: "identity", orgId: null },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: { valueMs: issuedAtMs, source: "jwt-iat" },
      revocationAnchor: { valueMs: issuedAtMs, source: "jwt-iat" },
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-personal");
  });

  it("refuses a legacy connect JWT with a retryable failure when its org lookup is unavailable", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "unavailable" });
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-unavailable",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it.each([123, { id: "org_123" }, ""])(
    "rejects an A2A JWT with malformed org_id: %j",
    async (orgId) => {
      const token = await sign({
        sub: "ci@example.com",
        org_id: orgId,
      });
      const res = await verifyAuth(`Bearer ${token}`);
      expect(res).toEqual({ authed: false, refusal: "invalid" });
      expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    },
  );

  it("preserves the framework first-party MCP marker from audience-bound connect-scoped tokens", async () => {
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue({
      orgId: "org_123",
      orgDomain: null,
    });
    const token = await sign(
      {
        sub: "svc-mcp-client@service.org_123",
        scope: "mcp-connect",
        jti: "jti-first-party",
        org_id: "org_123",
        agent_native_first_party_mcp: true,
      },
      SECRET,
      {
        audience: "https://assets.example.com/_agent-native/mcp",
      },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(res.authed).toBe(true);
    expect(res.identity).toMatchObject({
      userEmail: "svc-mcp-client@service.org_123",
      orgId: "org_123",
      firstPartyMcp: true,
    });
    expect(res.callerContext?.firstPartyMcp).toBe(true);
    expect(res.callerContext).toEqual({
      credentialKind: "a2a-deployment",
      firstPartyMcp: true,
      principal: {
        kind: "asserted-user",
        email: "svc-mcp-client@service.org_123",
      },
      organization: {
        scope: { kind: "identity", orgId: "org_123" },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: { valueMs: signedIssuedAtMs(token), source: "jwt-iat" },
      revocationAnchor: null,
    });
  });

  it("preserves the admitted organization-secret marker without asserting a user", async () => {
    process.env.A2A_SECRET = "different-global-secret";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
    });
    const resourceUrl = "https://assets.example.com/mcp";
    const token = await sign(
      {
        sub: "asserted@example.com",
        org_domain: "builder.io",
        agent_native_first_party_mcp: true,
      },
      "org-a2a-secret",
      { audience: resourceUrl },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl });
    expect(res.identity).toMatchObject({
      userEmail: undefined,
      identityAssurance: "organization",
      firstPartyMcp: true,
    });
    expect(res.callerContext).toMatchObject({
      credentialKind: "a2a-organization",
      principal: { kind: "organization" },
      firstPartyMcp: true,
    });
  });

  it("rejects a first-party MCP token without an audience", async () => {
    const token = await sign({
      sub: "svc-mcp-client@service.org_123",
      scope: "mcp-connect",
      jti: "jti-first-party-no-aud",
      org_id: "org_123",
      agent_native_first_party_mcp: true,
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(res.authed).toBe(false);
    expect(res.callerContext).toBeUndefined();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("rejects a first-party MCP token audience-bound to another app", async () => {
    const token = await sign(
      {
        sub: "svc-mcp-client@service.org_123",
        scope: "mcp-connect",
        jti: "jti-first-party-wrong-aud",
        org_id: "org_123",
        agent_native_first_party_mcp: true,
      },
      SECRET,
      {
        audience: "https://assets.example.com/_agent-native/mcp",
      },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://design.example.com/_agent-native/mcp",
    });
    expect(res.authed).toBe(false);
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("resolves an org SERVICE token to a synthetic service identity with orgId", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "service",
      ownerEmail: "svc-ci@service.org_123",
      orgId: "org_123",
    });
    const token = await sign({
      sub: "svc-ci@service.org_123",
      scope: "mcp-connect",
      jti: "jti-svc",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "svc-ci@service.org_123",
      identityAssurance: "service",
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: "org_123",
      orgDomain: undefined,
    });
    const issuedAtMs = signedIssuedAtMs(token);
    expect(res.callerContext).toEqual({
      credentialKind: "connect-legacy",
      firstPartyMcp: false,
      principal: { kind: "service", email: "svc-ci@service.org_123" },
      organization: {
        scope: { kind: "identity", orgId: "org_123" },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: { valueMs: issuedAtMs, source: "jwt-iat" },
      revocationAnchor: { valueMs: issuedAtMs, source: "jwt-iat" },
    });
    expect(res.fullSurface).toBe(true);
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-svc");
  });

  describe("service principal governance", () => {
    async function serviceToken(jti: string) {
      lookupConnectTokenOrgMock.mockResolvedValue({
        status: "found",
        kind: "service",
        ownerEmail: "svc-ci@service.org_123",
        orgId: "org_123",
      });
      return sign({
        sub: "svc-ci@service.org_123",
        scope: "mcp-connect",
        jti,
        org_id: "org_123",
      });
    }

    it.each(["suspended", "retired"])(
      "refuses a %s service principal without marking the token used",
      async (status) => {
        evaluateServicePrincipalMock.mockResolvedValue({
          status,
          policy: { lifecycle: status },
        });
        const token = await serviceToken("jti-svc-inactive");
        const res = await verifyAuth(`Bearer ${token}`);
        expect(res).toEqual({
          authed: false,
          refusal: "service-principal-inactive",
        });
        expect(evaluateServicePrincipalMock).toHaveBeenCalledWith(
          "svc-ci@service.org_123",
          "org_123",
        );
        expect(touchTokenUsedMock).not.toHaveBeenCalled();
        expect(recordServicePrincipalDenialMock).toHaveBeenCalledWith(
          expect.objectContaining({
            actionName: "mcp:admission",
            caller: "mcp",
            error: expect.objectContaining({ statusCode: 403 }),
          }),
        );
      },
    );

    it("answers retryable unavailable when the policy cannot be read", async () => {
      evaluateServicePrincipalMock.mockResolvedValue({ status: "unavailable" });
      const token = await serviceToken("jti-svc-unavailable");
      const res = await verifyAuth(`Bearer ${token}`);
      expect(res).toEqual({ authed: false, unavailable: true });
      expect(touchTokenUsedMock).not.toHaveBeenCalled();
      expect(recordServicePrincipalDenialMock).not.toHaveBeenCalled();
    });

    it("admits an active governed principal", async () => {
      evaluateServicePrincipalMock.mockResolvedValue({
        status: "active",
        policy: { lifecycle: "active", allowedActions: ["read-*"] },
      });
      const token = await serviceToken("jti-svc-active");
      const res = await verifyAuth(`Bearer ${token}`);
      expect(res.authed).toBe(true);
      expect(res.identity?.identityAssurance).toBe("service");
    });

    it("admits an ungoverned (legacy) principal unchanged", async () => {
      const token = await serviceToken("jti-svc-legacy");
      const res = await verifyAuth(`Bearer ${token}`);
      expect(res.authed).toBe(true);
    });

    it("refuses a suspended principal on a first-party cross-app token too", async () => {
      evaluateServicePrincipalMock.mockResolvedValue({
        status: "suspended",
        policy: { lifecycle: "suspended" },
      });
      resolveA2AOrganizationMetadataByIdMock.mockResolvedValue({
        orgId: "org_123",
        orgDomain: null,
      });
      const resourceUrl = "https://assets.example.com/_agent-native/mcp";
      const token = await sign(
        {
          sub: "svc-ci@service.org_123",
          scope: "mcp-connect",
          jti: "jti-first-party-svc",
          org_id: "org_123",
          agent_native_first_party_mcp: true,
        },
        SECRET,
        { audience: resourceUrl },
      );
      const res = await verifyAuth(`Bearer ${token}`, undefined, {
        resourceUrl,
      });
      expect(res).toEqual({
        authed: false,
        refusal: "service-principal-inactive",
      });
      expect(evaluateServicePrincipalMock).toHaveBeenCalledWith(
        "svc-ci@service.org_123",
        "org_123",
      );
    });
  });

  it("rejects a revoked org SERVICE token (same revocation gate as personal)", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "revoked" });
    const token = await sign({
      sub: "svc-ci@service.org_123",
      scope: "mcp-connect",
      jti: "jti-svc-revoked",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "revoked" });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-svc-revoked");
  });

  it("accepts an audience-bound standard MCP OAuth access token", async () => {
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      orgId: "org_123",
      orgDomain: "builder.io",
      clientId: "client-123",
      scope: "mcp:read mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
    expect(res.identity).toEqual({
      userEmail: "oauth@example.com",
      identityAssurance: "user",
      // Signed without a grant time, like every token issued before grant
      // times existed, so its own `iat` is the issue time.
      mcpCredentialIssuedAtMs: expect.any(Number),
      orgId: "org_123",
      orgDomain: "builder.io",
      oauthScopes: ["mcp:read", "mcp:apps"],
      oauthClientId: "client-123",
    });
    const issuedAtMs = signedIssuedAtMs(token);
    expect(res.callerContext).toEqual({
      credentialKind: "oauth",
      firstPartyMcp: false,
      principal: { kind: "signed-subject", email: "oauth@example.com" },
      organization: {
        scope: { kind: "identity", orgId: "org_123" },
        domain: { kind: "signed-claim", value: "builder.io" },
      },
      oauth: { scopes: ["mcp:read", "mcp:apps"], clientId: "client-123" },
      issuedAt: { valueMs: issuedAtMs, source: "jwt-iat" },
      revocationAnchor: { valueMs: issuedAtMs, source: "jwt-iat" },
    });
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("preserves read-only OAuth scopes and client attribution in caller context", async () => {
    const resource = "https://mail.example.test/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      orgId: null,
      clientId: "read-only-client",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.example.test",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.callerContext?.oauth).toEqual({
      scopes: ["mcp:read"],
      clientId: "read-only-client",
    });
    expect(
      hasMcpOAuthScope(res.callerContext?.oauth?.scopes, "mcp:write"),
    ).toBe(false);
    expect(res.identity?.oauthScopes).toEqual(["mcp:read"]);
    expect(res.identity?.oauthClientId).toBe("read-only-client");
  });

  it("keeps a signed OAuth domain unverified when an explicit org wins resolution", async () => {
    const resource = "https://mail.example.test/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      orgId: "org-explicit",
      orgDomain: "unrelated.example.test",
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.example.test",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.callerContext?.organization).toEqual({
      scope: { kind: "identity", orgId: "org-explicit" },
      domain: { kind: "signed-claim", value: "unrelated.example.test" },
    });
    expect(await resolveMcpIdentityOrgId(res.identity)).toBe("org-explicit");
    expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
  });

  it.each([
    ["member", "found", "member", "accepted"],
    ["removed member", "found", "not-member", "not-member"],
    ["missing mapping", "not-found", "member", "invalid"],
    ["ambiguous mapping", "ambiguous", "member", "invalid"],
    ["directory outage", "outage", "member", "unavailable"],
    ["membership outage", "found", "unavailable", "unavailable"],
  ])(
    "checks domain-only OAuth through MCP and action bearer admission for %s",
    async (_name, mapping, membership, outcome) => {
      const issuer = "https://mail.example.test";
      const resource = issuer + "/mcp";
      const email = "oauth@example.com";
      const token = await signMcpOAuthAccessToken({
        ownerEmail: email,
        orgDomain: "example.test",
        clientId: "client-123",
        scope: "mcp:read",
        resource,
        issuer,
      });
      const authorization = "Bearer " + token;
      const event = new H3Event(
        new Request(issuer + "/_agent-native/actions/list", {
          method: "POST",
          headers: {
            authorization,
            host: "mail.example.test",
            "x-forwarded-proto": "https",
          },
        }),
      );
      resolveOrgIdForEmailMock.mockResolvedValue("fallback-org");
      if (mapping === "outage")
        lookupOrgByDomainMock.mockRejectedValue(
          Object.assign(new Error("directory unavailable"), { code: "57014" }),
        );
      else
        lookupOrgByDomainMock.mockResolvedValue(
          mapping === "found"
            ? {
                status: mapping,
                org: { orgId: "org-domain", orgName: "Example" },
              }
            : { status: mapping },
        );
      if (mapping === "found")
        checkCredentialOrgMembershipMock
          .mockResolvedValueOnce(membership)
          .mockResolvedValueOnce(membership);
      const res = await verifyAuth(authorization, undefined, {
        resourceUrl: resource,
        requestOrigin: issuer,
      });
      const session = await getMcpOAuthBearerSession(event);
      const accepted = outcome === "accepted";
      const memberAuth = expect.objectContaining({
        authed: true,
        identity: expect.objectContaining({ orgId: "org-domain" }),
        callerContext: expect.objectContaining({
          organization: {
            scope: { kind: "identity", orgId: "org-domain" },
            domain: { kind: "signed-claim", value: "example.test" },
          },
        }),
      });
      const expectedAuth = accepted
        ? memberAuth
        : outcome === "unavailable"
          ? { authed: false, unavailable: true }
          : { authed: false, refusal: outcome };
      expect(res).toEqual(expectedAuth);
      expect(
        res.identity ? await resolveMcpIdentityOrgId(res.identity) : undefined,
      ).toBe(accepted ? "org-domain" : undefined);
      const memberSession = expect.objectContaining({
        email,
        orgId: "org-domain",
      });
      expect(session).toEqual(accepted ? memberSession : null);
      const grant = { clientId: "client-123", email, orgId: null, resource };
      const expectedGrantCalls = accepted ? [[grant], [grant]] : [];
      expect(getOAuthGrantStandingMock.mock.calls).toEqual(expectedGrantCalls);
      expect(recordOAuthClientActivityMock.mock.calls).toEqual(
        expectedGrantCalls,
      );
      expect(touchTokenUsedMock).not.toHaveBeenCalled();
      expect(isCredentialMembershipUnavailable(event)).toBe(
        outcome === "unavailable",
      );
      expect(lookupOrgByDomainMock.mock.calls).toEqual([
        ["example.test"],
        ["example.test"],
      ]);
      const expected = { email, orgId: "org-domain", requestOrigin: issuer };
      expect(checkCredentialOrgMembershipMock.mock.calls).toEqual(
        mapping === "found" ? [[expected], [expected]] : [],
      );
      expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
    },
  );

  it("distinguishes omitted OAuth org scope from explicit Personal scope", async () => {
    resolveOrgIdForEmailMock.mockResolvedValue("org-email");
    const resource = "https://mail.example.test/mcp";
    const base = {
      ownerEmail: "oauth@example.com",
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.example.test",
    };
    const omitted = await verifyAuth(
      `Bearer ${await signMcpOAuthAccessToken(base)}`,
      undefined,
      { resourceUrl: resource },
    );
    const personal = await verifyAuth(
      `Bearer ${await signMcpOAuthAccessToken({ ...base, orgId: null })}`,
      undefined,
      { resourceUrl: resource },
    );
    expect(omitted.callerContext?.organization).toEqual({
      scope: { kind: "unresolved" },
      domain: { kind: "absent" },
    });
    expect(personal.callerContext?.organization).toEqual({
      scope: { kind: "identity", orgId: null },
      domain: { kind: "absent" },
    });
    expect(await resolveMcpIdentityOrgId(omitted.identity)).toBe("org-email");
    expect(await resolveMcpIdentityOrgId(personal.identity)).toBeUndefined();
    expect(resolveOrgIdForEmailMock).toHaveBeenCalledTimes(1);
  });

  it("anchors a standard MCP OAuth access token at its signed grant time, not its iat", async () => {
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const grantCreatedAtMs = Date.now() - 3 * 24 * 60 * 60 * 1000;
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      clientId: "client-123",
      scope: "mcp:read mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      grantCreatedAtMs,
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.identity?.mcpCredentialIssuedAtMs).toBe(grantCreatedAtMs);
    expect(res.callerContext).toEqual({
      credentialKind: "oauth",
      firstPartyMcp: false,
      principal: { kind: "signed-subject", email: "oauth@example.com" },
      organization: {
        scope: { kind: "unresolved" },
        domain: { kind: "absent" },
      },
      oauth: { scopes: ["mcp:read", "mcp:apps"], clientId: "client-123" },
      issuedAt: { valueMs: signedIssuedAtMs(token), source: "jwt-iat" },
      revocationAnchor: {
        valueMs: grantCreatedAtMs,
        source: "signed-grant-created-at",
      },
    });
  });

  it("describes shared-key OAuth subject and grant claims without implying local issuance", async () => {
    const resource = "https://mail.example.test/mcp";
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "sibling-assertion@example.test",
      org_id: null,
      client_id: "sibling-client",
      agent_native_first_party_mcp: true,
      scope: "mcp:read",
      resource,
      grant_created_at_ms: 1_650_000_000_000,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://sibling.example.test")
      .setAudience(resource)
      .setIssuedAt(1_700_000_000)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.identity).toMatchObject({
      userEmail: "sibling-assertion@example.test",
      identityAssurance: "user",
      orgId: null,
      mcpCredentialIssuedAtMs: 1_650_000_000_000,
    });
    expect(res.callerContext).toEqual({
      credentialKind: "oauth",
      firstPartyMcp: false,
      principal: {
        kind: "signed-subject",
        email: "sibling-assertion@example.test",
      },
      organization: {
        scope: { kind: "identity", orgId: null },
        domain: { kind: "absent" },
      },
      oauth: { scopes: ["mcp:read"], clientId: "sibling-client" },
      issuedAt: { valueMs: 1_700_000_000_000, source: "jwt-iat" },
      revocationAnchor: {
        valueMs: 1_650_000_000_000,
        source: "signed-grant-created-at",
      },
    });
    expect(res.identity?.firstPartyMcp).toBeUndefined();
    expect(res.callerContext?.firstPartyMcp).toBe(false);
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("reports fractional OAuth iat without changing the legacy revocation anchor", async () => {
    const resource = "https://mail.example.test/mcp";
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "oauth@example.com",
      org_id: null,
      client_id: "client-123",
      scope: "mcp:read",
      resource,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(resource)
      .setIssuedAt(1_700_000_000.125)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.identity?.mcpCredentialIssuedAtMs).toBeUndefined();
    expect(res.callerContext?.issuedAt).toEqual({
      valueMs: 1_700_000_000_125,
      source: "jwt-iat",
    });
    expect(res.callerContext?.revocationAnchor).toBeNull();
  });

  it("does not invent an issue time or revocation anchor for a legacy token without iat", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: null,
    });
    const token = await new jose.SignJWT({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-no-iat",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity?.mcpCredentialIssuedAtMs).toBeUndefined();
    expect(res.callerContext).toEqual({
      credentialKind: "connect-legacy",
      firstPartyMcp: false,
      principal: { kind: "connect-subject", email: "ci@example.com" },
      organization: {
        scope: { kind: "identity", orgId: null },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: null,
      revocationAnchor: null,
    });
  });

  it("rejects a standard MCP OAuth access token for another resource", async () => {
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      clientId: "client-123",
      scope: "mcp:read",
      resource: "https://mail.agent-native.com/_agent-native/mcp",
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://calendar.agent-native.com/_agent-native/mcp",
    });
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
  });

  it("accepts a connect-minted MCP OAuth token whose jti is not revoked", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "oauth-connect@example.com",
      orgId: null,
    });
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth-connect@example.com",
      clientId: "agent-native-connect",
      scope: "mcp:read mcp:write mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-oauth-active",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
    expect(res.identity).toMatchObject({
      userEmail: "oauth-connect@example.com",
      oauthClientId: "agent-native-connect",
    });
    const issuedAtMs = signedIssuedAtMs(token);
    expect(res.callerContext).toEqual({
      credentialKind: "connect-oauth",
      firstPartyMcp: false,
      principal: {
        kind: "connect-subject",
        email: "oauth-connect@example.com",
      },
      organization: {
        scope: { kind: "identity", orgId: null },
        domain: { kind: "absent" },
      },
      oauth: {
        scopes: ["mcp:read", "mcp:write", "mcp:apps"],
        clientId: "agent-native-connect",
      },
      issuedAt: { valueMs: issuedAtMs, source: "jwt-iat" },
      revocationAnchor: { valueMs: issuedAtMs, source: "jwt-iat" },
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-oauth-active");
    expect(touchTokenUsedMock).toHaveBeenCalledWith("jti-oauth-active");
  });

  it("restores org scope for a legacy connect OAuth token from its stored token row", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "oauth-connect@example.com",
      orgId: "org_legacy",
    });
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth-connect@example.com",
      clientId: "agent-native-connect",
      scope: "mcp:read mcp:write mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-oauth-legacy",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.identity).toMatchObject({
      userEmail: "oauth-connect@example.com",
      orgId: "org_legacy",
      oauthClientId: "agent-native-connect",
    });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-oauth-legacy");
  });

  it("refuses a legacy connect OAuth token with a retryable failure when its org lookup is unavailable", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "unavailable" });
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth-connect@example.com",
      clientId: "agent-native-connect",
      scope: "mcp:read mcp:write mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-oauth-unavailable",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("rejects a revoked connect-minted MCP OAuth token", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "revoked" });
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth-connect@example.com",
      clientId: "agent-native-connect",
      scope: "mcp:read mcp:write mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-oauth-revoked",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res).toEqual({ authed: false, refusal: "revoked" });
    expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith("jti-oauth-revoked");
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("answers a retryable outage for a connect-minted MCP OAuth token whose revocation state can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "unavailable" });
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth-connect@example.com",
      clientId: "agent-native-connect",
      scope: "mcp:read mcp:write mcp:apps",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-oauth-unreadable",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("rejects a connect-scoped token without a jti", async () => {
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("rejects a connect-scoped token whose jti has been revoked", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "revoked" });
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-revoked",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "revoked" });
    expect(res.identity).toBeUndefined();
  });

  it("answers a retryable outage, not admission, when revocation state can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "unavailable" });
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-x",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("still rejects a bad signature regardless of scope claim", async () => {
    const forged = await new jose.SignJWT({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-x",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("WRONG-SECRET"));
    const res = await verifyAuth(`Bearer ${forged}`);
    expect(res.authed).toBe(false);
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });

  it("refuses a token declaring the MCP OAuth type that fails to verify as one, though it would pass as an A2A JWT", async () => {
    const token = await sign({
      sub: "a@example.com",
      typ: "agent-native-mcp-oauth",
    });
    expect(await verifyAuth(`Bearer ${token}`)).toEqual({
      authed: false,
      refusal: "invalid",
    });
  });

  it("still admits a configured static token shaped like a connect token it cannot verify", async () => {
    const staticToken = await sign(
      { sub: "a@example.com", scope: "mcp-connect", jti: "jti-static" },
      "an-earlier-signing-key",
    );
    process.env.ACCESS_TOKEN = staticToken;
    process.env.AGENT_NATIVE_OWNER_EMAIL = "owner@example.com";
    const res = await verifyAuth(`Bearer ${staticToken}`);
    expect(res).toMatchObject({
      authed: true,
      identity: { userEmail: "owner@example.com" },
    });
    expect(res.callerContext).toMatchObject({
      credentialKind: "static",
      firstPartyMcp: false,
      principal: { kind: "owner-hint", email: "owner@example.com" },
      issuedAt: null,
      revocationAnchor: null,
    });
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
  });
});

// Bug #3: a connected real caller (connect-minted token / `mcp install` /
// ACCESS_TOKEN / production) must get the FULL MCP tool surface even in local
// dev — the documented external-agents contract. `verifyAuth` reports this via
// `fullSurface`, which `createMCPServerForRequest` uses to swap in
// `config.productionActions`. The pure unauthenticated dev-open path stays
// sparse (`fullSurface: false`).
describe("verifyAuth — fullSurface (real-caller → full MCP surface)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    isOrgMemberForA2AMock.mockResolvedValue(true);
    lookupOrgByDomainMock.mockResolvedValue({ status: "not-found" });
    resolveOrgIdForEmailMock.mockResolvedValue(null);
    delete process.env.A2A_SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
    delete process.env.AGENT_NATIVE_OWNER_EMAIL;
  });
  afterEach(() => {
    delete process.env.A2A_SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
    delete process.env.AGENT_NATIVE_OWNER_EMAIL;
  });

  it("connect-minted JWT → fullSurface true", async () => {
    process.env.A2A_SECRET = SECRET;
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "a@example.com",
      orgId: null,
    });
    const token = await sign({
      sub: "a@example.com",
      scope: "mcp-connect",
      jti: "jti-connect",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
  });

  it("ordinary A2A delegation JWT → fullSurface true", async () => {
    process.env.A2A_SECRET = SECRET;
    const token = await sign({ sub: "a@example.com" });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
  });

  it("matching ACCESS_TOKEN → fullSurface true", async () => {
    process.env.ACCESS_TOKEN = "static-tok";
    process.env.AGENT_NATIVE_OWNER_EMAIL = "owner@example.com";
    const res = await verifyAuth("Bearer static-tok");
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
    expect(res.identity?.userEmail).toBe("owner@example.com");
    expect(res.callerContext?.oauth).toBeNull();
    expect(
      hasMcpOAuthScope(res.callerContext?.oauth?.scopes, "mcp:write"),
    ).toBe(true);
    expect(res.callerContext).toEqual({
      credentialKind: "static",
      firstPartyMcp: false,
      principal: { kind: "owner-hint", email: "owner@example.com" },
      organization: {
        scope: { kind: "unresolved" },
        domain: { kind: "absent" },
      },
      oauth: null,
      issuedAt: null,
      revocationAnchor: null,
    });
  });

  it("accepts bearer auth scheme case-insensitively with flexible spacing", async () => {
    process.env.ACCESS_TOKEN = "static-tok";
    process.env.AGENT_NATIVE_OWNER_EMAIL = "owner@example.com";
    const res = await verifyAuth("  bearer   static-tok  ");
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("owner@example.com");
  });

  it("no auth configured + trusted local owner hint (mcp install) → authed, fullSurface true", async () => {
    const res = await verifyAuth(undefined, "owner@example.com", {
      allowLocalOwnerHint: true,
    });
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
    expect(res.callerContext).toMatchObject({
      credentialKind: "dev-open",
      firstPartyMcp: false,
      principal: { kind: "owner-hint", email: "owner@example.com" },
      issuedAt: null,
      revocationAnchor: null,
    });
  });

  it("no auth configured + no owner header (bare dev probe) → authed, fullSurface false (sparse)", async () => {
    const res = await verifyAuth(undefined, undefined);
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(false);
    expect(res.callerContext).toMatchObject({
      credentialKind: "dev-open",
      firstPartyMcp: false,
      principal: { kind: "anonymous" },
      issuedAt: null,
      revocationAnchor: null,
    });
  });

  it("no auth configured but allowDevOpen:false (deployed, no secret) → rejected", async () => {
    const res = await verifyAuth(undefined, "owner@example.com", {
      allowDevOpen: false,
    });
    expect(res.authed).toBe(false);
  });

  it("standard MCP OAuth token without A2A_SECRET → authed even when dev-open is disabled", async () => {
    process.env.BETTER_AUTH_SECRET = SECRET;
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      allowDevOpen: false,
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.fullSurface).toBe(true);
    expect(res.identity).toMatchObject({
      userEmail: "oauth@example.com",
      oauthScopes: ["mcp:read"],
    });
  });

  it("accepts standard MCP OAuth tokens with lowercase bearer headers", async () => {
    process.env.BETTER_AUTH_SECRET = SECRET;
    const resource = "https://mail.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`bearer  ${token}`, undefined, {
      allowDevOpen: false,
      resourceUrl: resource,
    });
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("oauth@example.com");
  });
});

describe("verifyAuth — the token's organization must still be the user's", () => {
  const resource = "https://mail.agent-native.com/mcp";

  function oauthToken(orgId: string | null) {
    return signMcpOAuthAccessToken({
      ownerEmail: "oauth@example.com",
      orgId,
      orgDomain: null,
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    checkCredentialOrgMembershipMock.mockResolvedValue("member");
    isOrgMemberForA2AMock.mockReset();
    isOrgMemberForA2AMock.mockResolvedValue(true);
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    process.env.A2A_SECRET = SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
  });
  afterEach(() => {
    delete process.env.A2A_SECRET;
  });

  it("admits an OAuth token while its user is still a member of its org", async () => {
    const res = await verifyAuth(
      `Bearer ${await oauthToken("org_123")}`,
      undefined,
      {
        resourceUrl: resource,
        requestOrigin: "https://mail.agent-native.com",
      },
    );
    expect(res).toMatchObject({
      authed: true,
      identity: { userEmail: "oauth@example.com", orgId: "org_123" },
    });
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledTimes(1);
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledWith({
      orgId: "org_123",
      email: "oauth@example.com",
      requestOrigin: "https://mail.agent-native.com",
    });
  });

  it("rejects an OAuth token once its user has left its org", async () => {
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    const res = await verifyAuth(
      `Bearer ${await oauthToken("org_123")}`,
      undefined,
      {
        resourceUrl: resource,
      },
    );
    expect(res).toEqual({ authed: false, refusal: "not-member" });
  });

  it("fails closed, and says so, when the membership check cannot run", async () => {
    checkCredentialOrgMembershipMock.mockResolvedValue("unavailable");
    const res = await verifyAuth(
      `Bearer ${await oauthToken("org_123")}`,
      undefined,
      {
        resourceUrl: resource,
      },
    );
    expect(res).toEqual({ authed: false, unavailable: true });
  });

  it("does not check membership for a Personal-scope token", async () => {
    const res = await verifyAuth(
      `Bearer ${await oauthToken(null)}`,
      undefined,
      {
        resourceUrl: resource,
      },
    );
    expect(res).toMatchObject({ authed: true, identity: { orgId: null } });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
  });

  it("binds an A2A token's domain-only org claim to local metadata without receiver membership", async () => {
    isOrgMemberForA2AMock.mockResolvedValue(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org_builder",
      orgDomain: "builder.io",
    });
    const token = await sign({
      sub: "a@example.com",
      org_domain: "builder.io",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res.authed).toBe(true);
    expect(res.identity?.orgId).toBe("org_builder");
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("checks the stored org of a legacy connect token", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: "org_legacy",
    });
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-legacy",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "not-member" });
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: "org_legacy",
        email: "ci@example.com",
      }),
    );
  });

  it("checks the org claim of a connect token", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "service",
      ownerEmail: "svc-ci@service.org_123",
      orgId: "org_123",
    });
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    const token = await sign({
      sub: "svc-ci@service.org_123",
      scope: "mcp-connect",
      jti: "jti-service",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "not-member" });
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: "org_123",
        email: "svc-ci@service.org_123",
      }),
    );
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("rejects a connect token whose subject or org claim differs from its stored row", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: "org_123",
    });
    const token = await sign({
      sub: "other@example.com",
      scope: "mcp-connect",
      jti: "jti-mismatch",
      org_id: "org_other",
    });

    expect(await verifyAuth(`Bearer ${token}`)).toEqual({
      authed: false,
      refusal: "identity-mismatch",
    });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("rejects an org-bearing connect token without local JTI provenance", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-untracked-org",
      org_id: "org_123",
    });

    expect(await verifyAuth(`Bearer ${token}`)).toEqual({
      authed: false,
      refusal: "unknown-connect-token",
    });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
  });

  it.each(["legacy", "oauth"])(
    "passes local service provenance for an authenticated %s connect credential with an org claim",
    async (transport) => {
      const stored = {
        status: "found",
        kind: "service",
        ownerEmail: "svc-ci@service.org_123",
        orgId: "org_123",
      };
      lookupConnectTokenOrgMock.mockResolvedValue(stored);
      const token =
        transport === "legacy"
          ? await sign({
              sub: stored.ownerEmail,
              scope: "mcp-connect",
              jti: "jti-service-provenance",
              org_id: stored.orgId,
            })
          : await signMcpOAuthAccessToken({
              ownerEmail: stored.ownerEmail,
              orgId: stored.orgId,
              service: true,
              clientId: "agent-native-connect",
              jti: "jti-service-provenance",
              scope: "mcp:read",
              resource,
              issuer: "https://mail.agent-native.com",
            });

      const res = await verifyAuth(`Bearer ${token}`, undefined, {
        resourceUrl: resource,
      });
      expect(res.authed).toBe(true);
      expect(res.callerContext).toMatchObject({
        credentialKind:
          transport === "legacy" ? "connect-legacy" : "connect-oauth",
        principal: { kind: "service", email: stored.ownerEmail },
        organization: { scope: { kind: "identity", orgId: stored.orgId } },
      });
      expect(lookupConnectTokenOrgMock).toHaveBeenCalledWith(
        "jti-service-provenance",
      );
      expect(checkCredentialOrgMembershipMock).toHaveBeenCalledWith({
        orgId: stored.orgId,
        email: stored.ownerEmail,
        requestOrigin: undefined,
        storedConnectToken: stored,
      });
    },
  );

  it("answers a retryable failure for a connect token with an org claim when stored provenance is unreadable", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "unavailable" });
    const token = await sign({
      sub: "svc-ci@service.org_123",
      scope: "mcp-connect",
      jti: "jti-service-provenance-unavailable",
      org_id: "org_123",
    });
    expect(await verifyAuth(`Bearer ${token}`)).toEqual({
      authed: false,
      unavailable: true,
    });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("does not record use of a connect token it cannot admit", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: "org_123",
    });
    checkCredentialOrgMembershipMock.mockResolvedValue("unavailable");
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-unchecked",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("records use of a connect token once its user is confirmed as a member", async () => {
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "ci@example.com",
      orgId: "org_123",
    });
    const token = await sign({
      sub: "ci@example.com",
      scope: "mcp-connect",
      jti: "jti-member",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toMatchObject({ authed: true, identity: { orgId: "org_123" } });
    expect(touchTokenUsedMock).toHaveBeenCalledWith("jti-member");
  });

  it("accepts a globally signed A2A org claim with local metadata and no receiver membership", async () => {
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    isOrgMemberForA2AMock.mockResolvedValue(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org_123",
      orgDomain: "builder.io",
    });
    const token = await sign({
      sub: "a@example.com",
      org_domain: "builder.io",
      org_id: "org_123",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "a@example.com",
        orgId: "org_123",
        orgDomain: "builder.io",
      },
    });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects a globally signed A2A org claim that conflicts with local domain metadata", async () => {
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org_builder",
      orgDomain: "builder.io",
    });
    const token = await sign({
      sub: "a@example.com",
      org_domain: "builder.io",
      org_id: "org_evil",
    });

    await expect(verifyAuth(`Bearer ${token}`)).resolves.toEqual({
      authed: false,
      refusal: "invalid",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it.each([
    "57014",
    "ECONNREFUSED",
    "EAI_AGAIN",
    "CONNECT_TIMEOUT",
    "ETIMEDOUT",
    "42501",
  ])(
    "keeps global org identity unavailable when local metadata cannot be read: %s",
    async (code) => {
      resolveA2AOrganizationMetadataByDomainMock.mockRejectedValueOnce(
        Object.assign(new Error("private database failure"), { code }),
      );
      const token = await sign({
        sub: "a@example.com",
        org_domain: "builder.io",
        org_id: "org_123",
      });

      const result = verifyAuth(`Bearer ${token}`);
      if (code !== "42501")
        await expect(result).resolves.toEqual({
          authed: false,
          unavailable: true,
        });
      else
        await expect(result).rejects.toMatchObject({
          statusCode: 500,
          retryable: false,
          cause: expect.objectContaining({ code }),
        });
      expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    },
  );

  it("accepts a domain-only A2A claim for a user absent from receiver membership", async () => {
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org_builder",
      orgDomain: "builder.io",
    });
    isOrgMemberForA2AMock.mockResolvedValue(false);
    const token = await sign({
      sub: "alice@acme.test",
      org_domain: "builder.io",
    });

    expect(await verifyAuth(`Bearer ${token}`)).toMatchObject({
      authed: true,
      identity: {
        userEmail: "alice@acme.test",
        orgId: "org_builder",
        orgDomain: "builder.io",
      },
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("trusts the org claim of a first-party MCP token from a sibling app", async () => {
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    isOrgMemberForA2AMock.mockResolvedValue(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org_123",
      orgDomain: "builder.io",
    });
    const token = await sign(
      {
        sub: "a@example.com",
        org_domain: "builder.io",
        scope: "mcp-connect",
        jti: "jti-first-party-member",
        org_id: "org_123",
        agent_native_first_party_mcp: true,
      },
      SECRET,
      { audience: "https://assets.example.com/_agent-native/mcp" },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "a@example.com",
        orgId: "org_123",
        firstPartyMcp: true,
      },
    });
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("accepts a source issue time only on an audience-checked first-party connect token", async () => {
    const resourceUrl = "https://assets.example.com/_agent-native/mcp";
    const sourceIssuedAtMs = Date.now() - 60_000;
    const token = await sign(
      {
        sub: "a@example.com",
        scope: "mcp-connect",
        agent_native_first_party_mcp: true,
        agent_native_mcp_credential_issued_at_ms: sourceIssuedAtMs,
      },
      SECRET,
      { audience: resourceUrl },
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl });

    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "a@example.com",
        mcpCredentialIssuedAtMs: sourceIssuedAtMs,
      },
    });
  });

  it("does not report a blank audience candidate as verified", async () => {
    const blankAudience = " ";
    const sourceIssuedAtMs = Date.now() - 60_000;
    const token = await sign(
      {
        sub: "a@example.com",
        scope: "mcp-connect",
        agent_native_first_party_mcp: true,
        agent_native_mcp_credential_issued_at_ms: sourceIssuedAtMs,
      },
      SECRET,
      { audience: blankAudience },
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: blankAudience,
    });

    expect(res.authed).toBe(true);
    expect(res.identity).not.toHaveProperty("mcpCredentialIssuedAtMs");
  });

  it("rejects a first-party delegated issue time more than one second after token iat", async () => {
    const resourceUrl = "https://assets.example.com/_agent-native/mcp";
    const token = await sign(
      {
        sub: "a@example.com",
        scope: "mcp-connect",
        agent_native_first_party_mcp: true,
        agent_native_mcp_credential_issued_at_ms: Date.now() + 60_000,
      },
      SECRET,
      { audience: resourceUrl },
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl });

    expect(res).toEqual({ authed: false, refusal: "invalid" });
  });

  it("binds a domain-only first-party token to the receiver's local organization", async () => {
    evaluateServicePrincipalMock.mockResolvedValue({ status: "not-service" });
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "recipient-org-by-domain",
      orgDomain: "builder.io",
    });
    const token = await sign(
      {
        sub: "a@example.com",
        scope: "mcp-connect",
        jti: "jti-first-party-domain-bound",
        org_domain: "builder.io",
        agent_native_first_party_mcp: true,
      },
      SECRET,
      { audience: "https://assets.example.com/_agent-native/mcp" },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "a@example.com",
        orgId: "recipient-org-by-domain",
        orgDomain: "builder.io",
        firstPartyMcp: true,
      },
    });
    expect(resolveA2AOrganizationMetadataByDomainMock).toHaveBeenCalledWith(
      "builder.io",
    );
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
  });

  it("keeps an unclaimed first-party token Personal without requiring connect scope", async () => {
    resolveOrgIdForEmailMock.mockResolvedValue("org-email-must-not-be-granted");
    const token = await sign(
      { sub: "member@example.test", agent_native_first_party_mcp: true },
      SECRET,
      { audience: "https://assets.example.com/_agent-native/mcp" },
    );
    const result = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(result).toMatchObject({
      authed: true,
      identity: { orgId: null, firstPartyMcp: true },
    });
    await expect(
      resolveMcpIdentityOrgId(result.identity),
    ).resolves.toBeUndefined();
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
  });

  it("preserves Personal scope for an unclaimed first-party token without org claims", async () => {
    const token = await sign(
      {
        sub: "a@example.com",
        scope: "mcp-connect",
        jti: "jti-first-party-unclaimed",
        agent_native_first_party_mcp: true,
      },
      SECRET,
      { audience: "https://assets.example.com/_agent-native/mcp" },
    );
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: "https://assets.example.com/_agent-native/mcp",
    });
    expect(res).toMatchObject({ authed: true, identity: { orgId: null } });
    await expect(
      resolveMcpIdentityOrgId(res.identity),
    ).resolves.toBeUndefined();
    expect(resolveA2AOrganizationMetadataByDomainMock).not.toHaveBeenCalled();
    expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    expect(lookupConnectTokenOrgMock).not.toHaveBeenCalled();
    expect(checkCredentialOrgMembershipMock).not.toHaveBeenCalled();
  });
});

describe("verifyAuth — organization-member delegation for MCP", () => {
  const resource = "https://workspace.example.test/dispatch/mcp";
  const orgSecret = "delegation-org-secret";
  const event = {
    node: {
      req: {
        headers: {
          host: "workspace.example.test",
          "x-forwarded-proto": "https",
        },
      },
    },
    context: {},
  };

  async function delegatedToken(
    secret = orgSecret,
    audience = resource,
    additionalClaims: Record<string, unknown> = {},
  ): Promise<string> {
    return new jose.SignJWT({
      typ: "agent-native-org-member-delegation",
      sub: "member@example.test",
      org_domain: "example.test",
      ...additionalClaims,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setJti("delegation-jti")
      .setExpirationTime("5m")
      .setAudience(audience)
      .sign(new TextEncoder().encode(secret));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    evaluateServicePrincipalMock.mockResolvedValue({ status: "not-service" });
    process.env.A2A_SECRET = SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "receiver-org",
      orgDomain: "example.test",
      secret: orgSecret,
      a2aMemberDelegationEnabled: true,
    });
    isOrgMemberForA2AMock.mockResolvedValue(true);
  });

  afterEach(() => {
    delete process.env.A2A_SECRET;
  });

  it("accepts the exact MCP audience only after org opt-in and current membership", async () => {
    const res = await verifyAuth(
      `Bearer ${await delegatedToken()}`,
      undefined,
      {
        resourceUrl: resource,
        requestOrigin: "https://workspace.example.test",
        event,
      },
    );

    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "member@example.test",
        identityAssurance: "org-member",
        orgId: "receiver-org",
        orgDomain: "example.test",
      },
    });
    expect(res.callerContext).toMatchObject({
      credentialKind: "a2a-org-member",
      firstPartyMcp: false,
      principal: { kind: "org-member", email: "member@example.test" },
      organization: {
        scope: { kind: "identity", orgId: "receiver-org" },
        domain: { kind: "local-metadata", value: "example.test" },
      },
      issuedAt: { valueMs: expect.any(Number), source: "jwt-iat" },
      revocationAnchor: null,
    });
    expect(isOrgMemberForA2AMock).toHaveBeenCalledWith(
      "receiver-org",
      "member@example.test",
      event,
    );
    expect(hasVerifiedMcpUserIdentity(res.identity)).toBe(false);
  });

  it("ignores issue-time claims on org-member delegation tokens", async () => {
    const sourceIssuedAtMs = Date.now() - 60_000;
    const token = await delegatedToken(orgSecret, resource, {
      agent_native_mcp_credential_issued_at_ms: sourceIssuedAtMs,
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
      event,
    });
    expect(res.authed).toBe(true);
    expect(res.identity).not.toHaveProperty("mcpCredentialIssuedAtMs");
    expect(checkCredentialEmailRetirementMock).not.toHaveBeenCalled();
  });

  it("rejects a first-party source credential whose original identity has been retired", async () => {
    checkCredentialEmailRetirementMock.mockResolvedValue("retired");
    const sourceIssuedAtMs = Date.now() - 60_000;
    const token = await sign(
      {
        sub: "member@example.test",
        scope: "mcp-connect",
        agent_native_first_party_mcp: true,
        agent_native_mcp_credential_issued_at_ms: sourceIssuedAtMs,
      },
      SECRET,
      { audience: resource },
    );

    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
      event,
    });

    expect(res).toEqual({ authed: false, refusal: "email-retired" });
    expect(checkCredentialEmailRetirementMock).toHaveBeenCalledWith({
      email: "member@example.test",
      issuedAt: Math.floor(sourceIssuedAtMs / 1000),
    });
  });

  it("does not assign a credential issue time to an organization service identity without a user", async () => {
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(orgSecret, resource, {
        agent_native_mcp_credential_issued_at_ms: Date.now() - 60_000,
        sub: undefined,
      })}`,
      undefined,
      { resourceUrl: resource, event },
    );
    expect(res).toEqual({ authed: false, refusal: "invalid" });
  });

  it("does not assign a user credential issue time to a verified service identity", async () => {
    evaluateServicePrincipalMock.mockResolvedValue({
      status: "ungoverned",
      orgId: "receiver-org",
      serviceName: "mail-sync",
    });
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(orgSecret, resource, {
        sub: "svc-mail-sync@service.receiver-org",
        agent_native_mcp_credential_issued_at_ms: Date.now() - 60_000,
      })}`,
      undefined,
      { resourceUrl: resource, event },
    );
    expect(res).toMatchObject({ authed: true });
    expect(res.identity).not.toHaveProperty("mcpCredentialIssuedAtMs");
  });

  it("does not grant MCP caller flags from org-member token claims", async () => {
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(orgSecret, resource, {
        agent_native_first_party_mcp: true,
        catalog_scope: "full",
      })}`,
      undefined,
      { resourceUrl: resource, event },
    );

    expect(res).toMatchObject({
      authed: true,
      identity: {
        userEmail: "member@example.test",
        identityAssurance: "org-member",
        orgId: "receiver-org",
        orgDomain: "example.test",
      },
      fullSurface: true,
      fullCatalog: false,
    });
    expect(res.identity).not.toHaveProperty("firstPartyMcp");
    expect(res.callerContext?.firstPartyMcp).toBe(false);
  });

  it.each([
    ["member delegation disabled", { a2aMemberDelegationEnabled: false }],
    ["sender is no longer a member", { member: false }],
  ])("rejects when %s", async (_label, condition) => {
    if ("a2aMemberDelegationEnabled" in condition) {
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "receiver-org",
        orgDomain: "example.test",
        secret: orgSecret,
        a2aMemberDelegationEnabled: false,
      });
    } else {
      isOrgMemberForA2AMock.mockResolvedValue(false);
    }

    const res = await verifyAuth(
      `Bearer ${await delegatedToken()}`,
      undefined,
      {
        resourceUrl: resource,
        event,
      },
    );

    expect(res).toEqual({ authed: false, refusal: "invalid" });
  });

  it("rejects a delegation minted for a different MCP audience", async () => {
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(orgSecret, "https://other.example.test/mcp")}`,
      undefined,
      { resourceUrl: resource, event },
    );

    expect(res).toEqual({ authed: false, refusal: "invalid" });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects a delegation minted for the same host without the mounted path", async () => {
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(
        orgSecret,
        "https://workspace.example.test/mcp",
      )}`,
      undefined,
      { resourceUrl: resource, event },
    );

    expect(res).toEqual({ authed: false, refusal: "invalid" });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("does not reclassify a rejected delegation as a static access token", async () => {
    const token = await delegatedToken(
      orgSecret,
      "https://other.example.test/mcp",
      { scope: "mcp-connect" },
    );
    process.env.ACCESS_TOKEN = token;

    const res = await verifyAuth(`Bearer ${token}`, "owner@example.test", {
      resourceUrl: resource,
      event,
    });

    expect(res).toEqual({ authed: false, refusal: "invalid" });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects an org secret that equals the receiver deployment secret", async () => {
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "receiver-org",
      orgDomain: "example.test",
      secret: SECRET,
      a2aMemberDelegationEnabled: true,
    });
    const res = await verifyAuth(
      `Bearer ${await delegatedToken(SECRET)}`,
      undefined,
      { resourceUrl: resource, event },
    );

    expect(res).toEqual({ authed: false, refusal: "invalid" });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("surfaces an unavailable membership lookup as retryable", async () => {
    isOrgMemberForA2AMock.mockRejectedValue(new Error("database unavailable"));
    const res = await verifyAuth(
      `Bearer ${await delegatedToken()}`,
      undefined,
      {
        resourceUrl: resource,
        event,
      },
    );

    expect(res).toEqual({ authed: false, unavailable: true });
  });
});

describe("verifyAuth — a credential for an address an email change retired", () => {
  const resource = "https://mail.agent-native.com/mcp";

  beforeEach(() => {
    vi.clearAllMocks();
    checkCredentialOrgMembershipMock.mockResolvedValue("member");
    checkCredentialEmailRetirementMock.mockResolvedValue("current");
    lookupConnectTokenOrgMock.mockResolvedValue({ status: "missing" });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    process.env.A2A_SECRET = SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
  });
  afterEach(() => {
    delete process.env.A2A_SECRET;
  });

  it("refuses an access token whose OAuth grant was revoked, however long its TTL", async () => {
    const signed = () =>
      signMcpOAuthAccessToken({
        ownerEmail: "gone@example.com",
        orgId: null,
        orgDomain: null,
        clientId: "client-123",
        scope: "mcp:read",
        resource,
        issuer: "https://mail.agent-native.com",
      });
    const token = await signed();
    getOAuthGrantStandingMock.mockResolvedValue("active");
    expect(
      (
        await verifyAuth(`Bearer ${token}`, undefined, {
          resourceUrl: resource,
        })
      ).authed,
    ).toBe(true);

    getOAuthGrantStandingMock.mockResolvedValue("revoked");
    expect(
      await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl: resource }),
    ).toEqual({ authed: false, refusal: "revoked" });
    expect(getOAuthGrantStandingMock).toHaveBeenLastCalledWith({
      clientId: "client-123",
      email: "gone@example.com",
      orgId: null,
      resource,
    });
    getOAuthGrantStandingMock.mockResolvedValue("active");
  });

  it("answers 503, not an auth challenge, when the grant check cannot run", async () => {
    getOAuthGrantStandingMock.mockRejectedValue(new Error("db down"));
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "a@example.com",
      orgId: null,
      orgDomain: null,
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    expect(
      await verifyAuth(`Bearer ${token}`, undefined, { resourceUrl: resource }),
    ).toEqual({ authed: false, unavailable: true });
    getOAuthGrantStandingMock.mockResolvedValue("active");
  });

  it("refuses a Personal OAuth token signed before its address was renamed away", async () => {
    checkCredentialEmailRetirementMock.mockResolvedValue("retired");
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "renamed@example.com",
      orgId: null,
      orgDomain: null,
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
    });
    expect(res).toEqual({ authed: false, refusal: "email-retired" });
    expect(checkCredentialEmailRetirementMock).toHaveBeenCalledWith({
      email: "renamed@example.com",
      issuedAt: expect.any(Number),
    });
  });

  it("refuses a Personal connect token for a retired address and records no use", async () => {
    checkCredentialEmailRetirementMock.mockResolvedValue("retired");
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "renamed@example.com",
      orgId: null,
    });
    const token = await sign({
      sub: "renamed@example.com",
      scope: "mcp-connect",
      jti: "jti-renamed",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, refusal: "email-retired" });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("answers a retryable failure when the retirement check cannot run", async () => {
    checkCredentialEmailRetirementMock.mockResolvedValue("unavailable");
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "renamed@example.com",
      orgId: null,
    });
    const token = await sign({
      sub: "renamed@example.com",
      scope: "mcp-connect",
      jti: "jti-unreadable",
    });
    const res = await verifyAuth(`Bearer ${token}`);
    expect(res).toEqual({ authed: false, unavailable: true });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("leaves a cross-app A2A token to its signer", async () => {
    checkCredentialEmailRetirementMock.mockResolvedValue("retired");
    const res = await verifyAuth(
      `Bearer ${await sign({ sub: "renamed@example.com" })}`,
    );
    expect(res).toMatchObject({
      authed: true,
      identity: { userEmail: "renamed@example.com" },
    });
    expect(checkCredentialEmailRetirementMock).not.toHaveBeenCalled();
  });
});

describe("verifyAuth — credentials of the local development identity", () => {
  const resource = "https://mail.agent-native.com/mcp";
  const hostedEvent = { loopback: false } as unknown as H3Event;
  const loopbackEvent = { loopback: true } as unknown as H3Event;

  beforeEach(() => {
    vi.clearAllMocks();
    checkCredentialOrgMembershipMock.mockResolvedValue("member");
    checkCredentialEmailRetirementMock.mockResolvedValue("current");
    evaluateServicePrincipalMock.mockResolvedValue({ status: "not-service" });
    lookupConnectTokenOrgMock.mockResolvedValue({
      status: "found",
      kind: "personal",
      ownerEmail: "dev@local.test",
      orgId: null,
    });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    process.env.A2A_SECRET = SECRET;
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
  });
  afterEach(() => {
    delete process.env.A2A_SECRET;
  });

  function oauthToken(clientId = "client-123") {
    return signMcpOAuthAccessToken({
      ownerEmail: "dev@local.test",
      orgId: null,
      orgDomain: null,
      clientId,
      scope: "mcp:read mcp:write",
      resource,
      issuer: "https://mail.agent-native.com",
      jti: "jti-dev",
    });
  }

  it("refuses an MCP OAuth token off loopback", async () => {
    const res = await verifyAuth(`Bearer ${await oauthToken()}`, undefined, {
      resourceUrl: resource,
      event: hostedEvent,
    });
    expect(res).toEqual({ authed: false, refusal: "local-dev-identity" });
  });

  it("refuses a connect token off loopback and records no use", async () => {
    const res = await verifyAuth(
      `Bearer ${await oauthToken("agent-native-connect")}`,
      undefined,
      { resourceUrl: resource, event: hostedEvent },
    );
    expect(res).toEqual({ authed: false, refusal: "local-dev-identity" });
    expect(touchTokenUsedMock).not.toHaveBeenCalled();
  });

  it("refuses a legacy connect token off loopback", async () => {
    const token = await sign({
      sub: "dev@local.test",
      scope: "mcp-connect",
      jti: "jti-dev",
      org_id: null,
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      event: hostedEvent,
    });
    expect(res).toEqual({ authed: false, refusal: "local-dev-identity" });
  });

  it("refuses the credential when no request is available to check", async () => {
    const res = await verifyAuth(`Bearer ${await oauthToken()}`, undefined, {
      resourceUrl: resource,
    });
    expect(res).toEqual({ authed: false, refusal: "local-dev-identity" });
  });

  it("accepts the credential on loopback", async () => {
    const res = await verifyAuth(
      `Bearer ${await oauthToken("agent-native-connect")}`,
      undefined,
      { resourceUrl: resource, event: loopbackEvent },
    );
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("dev@local.test");
  });

  it("leaves other owners' credentials alone off loopback", async () => {
    const token = await signMcpOAuthAccessToken({
      ownerEmail: "person@example.com",
      orgId: null,
      orgDomain: null,
      clientId: "client-123",
      scope: "mcp:read",
      resource,
      issuer: "https://mail.agent-native.com",
    });
    const res = await verifyAuth(`Bearer ${token}`, undefined, {
      resourceUrl: resource,
      event: hostedEvent,
    });
    expect(res.authed).toBe(true);
    expect(isLoopbackRequestMock).not.toHaveBeenCalled();
  });
});

describe("resolveMcpIdentityOrgId", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.clearAllMocks();
    lookupOrgByDomainMock.mockResolvedValue({ status: "not-found" });
    resolveOrgIdForEmailMock.mockResolvedValue(null);
  });

  it("uses an explicit org_id claim without extra lookup", async () => {
    await expect(
      resolveMcpIdentityOrgId({
        userEmail: "alice@example.com",
        orgId: "org-explicit",
        orgDomain: "example.com",
      }),
    ).resolves.toBe("org-explicit");

    expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
  });

  it("preserves explicit Personal scope without an email fallback", async () => {
    resolveOrgIdForEmailMock.mockResolvedValue("org-email");

    await expect(
      resolveMcpIdentityOrgId({
        userEmail: "alice@example.com",
        orgId: null,
        orgDomain: undefined,
      }),
    ).resolves.toBeUndefined();

    expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
  });

  it("resolves verified org_domain before falling back to email membership", async () => {
    lookupOrgByDomainMock.mockResolvedValue({
      status: "found",
      org: { orgId: "org-domain", orgName: "Example" },
    });
    resolveOrgIdForEmailMock.mockResolvedValue("org-email");

    await expect(
      resolveMcpIdentityOrgId({
        userEmail: "alice@example.com",
        orgDomain: "example.com",
      }),
    ).resolves.toBe("org-domain");

    expect(lookupOrgByDomainMock).toHaveBeenCalledWith("example.com");
    expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
  });

  it.each([
    ["unknown", { status: "not-found" }],
    ["ambiguous", { status: "ambiguous" }],
  ] as const)(
    "refuses a supplied %s org_domain without falling back to email membership",
    async (_label, resolution) => {
      lookupOrgByDomainMock.mockResolvedValue(resolution);
      resolveOrgIdForEmailMock.mockResolvedValue("org-email");

      await expect(
        resolveMcpIdentityOrgId({
          userEmail: "alice@example.com",
          orgDomain: "example.com",
        }),
      ).rejects.toBeInstanceOf(McpIdentityVerificationRefusedError);

      expect(lookupOrgByDomainMock).toHaveBeenCalledWith("example.com");
      expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
    },
  );

  it.each(["ECONNREFUSED", "EAI_AGAIN", "CONNECT_TIMEOUT", "ETIMEDOUT"])(
    "keeps domain transport %s retryable",
    async (code) => {
      const databaseError = Object.assign(
        new Error("database connection failed"),
        { code },
      );
      lookupOrgByDomainMock.mockRejectedValue(databaseError);

      const error = await resolveMcpIdentityOrgId({
        userEmail: "alice@example.com",
        orgDomain: "example.com",
      }).catch((cause: unknown) => cause);

      expect(error).toBeInstanceOf(McpIdentityVerificationUnavailableError);
      expect(error).toMatchObject({
        cause: databaseError,
        statusCode: 503,
        retryable: true,
      });
      expect(resolveOrgIdForEmailMock).not.toHaveBeenCalled();
    },
  );

  it.each(["ECONNREFUSED", "EAI_AGAIN", "CONNECT_TIMEOUT", "ETIMEDOUT"])(
    "keeps email membership transport %s retryable",
    async (code) => {
      const cause = Object.assign(
        new Error("Fake private network diagnostics"),
        { code },
      );
      resolveOrgIdForEmailMock.mockRejectedValue(cause);
      const error = await resolveMcpIdentityOrgId({
        userEmail: "member@example.test",
      }).catch((error: unknown) => error);
      expect(error).toMatchObject({ statusCode: 503, retryable: true, cause });
      expect(lookupOrgByDomainMock).not.toHaveBeenCalled();
    },
  );

  it("falls back to the verified user email when a token has no org claim", async () => {
    resolveOrgIdForEmailMock.mockResolvedValue("org-email");

    await expect(
      resolveMcpIdentityOrgId({
        userEmail: "alice@example.com",
        orgDomain: undefined,
      }),
    ).resolves.toBe("org-email");

    expect(resolveOrgIdForEmailMock).toHaveBeenCalledWith("alice@example.com");
  });

  it.each([
    ['relation "org_members" does not exist', "42P01"],
    ["permission denied for table org_members", "42501"],
    ["membership lookup failed", undefined],
  ] as const)(
    "keeps real email membership failures unavailable: %s",
    async (message, code) => {
      const org =
        await vi.importActual<typeof import("../org/context.js")>(
          "../org/context.js",
        );
      resolveOrgIdForEmailMock.mockImplementation(org.resolveOrgIdForEmail);
      const db = await import("../db/client.js");
      const execute = vi
        .fn()
        .mockRejectedValue(Object.assign(new Error(message), { code }));
      vi.spyOn(db, "getDbExec").mockReturnValue({ execute } as any);

      await expect(
        resolveMcpIdentityOrgId({ userEmail: "alice@example.test" }),
      ).rejects.toBeInstanceOf(McpIdentityVerificationUnavailableError);
      expect(execute).toHaveBeenCalledOnce();
    },
  );

  it("preserves Personal after a successful real membership read without rows", async () => {
    const org =
      await vi.importActual<typeof import("../org/context.js")>(
        "../org/context.js",
      );
    resolveOrgIdForEmailMock.mockImplementation(org.resolveOrgIdForEmail);
    const db = await import("../db/client.js");
    const execute = vi.fn().mockResolvedValue({ rows: [] });
    vi.spyOn(db, "getDbExec").mockReturnValue({ execute } as any);

    await expect(
      resolveMcpIdentityOrgId({ userEmail: "alice@example.test" }),
    ).resolves.toBeUndefined();
    expect(execute).toHaveBeenCalledOnce();
  });
});
