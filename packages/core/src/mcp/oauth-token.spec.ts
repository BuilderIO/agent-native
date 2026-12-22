import * as jose from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";

vi.mock("../server/better-auth-instance.js", () => ({
  getAuthSecret: () => "fallback-auth-secret",
}));

import {
  MCP_OAUTH_ACCESS_TOKEN_TTL,
  MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
  MCP_OAUTH_DEFAULT_SCOPE,
  MCP_OAUTH_SCOPES,
  hasMcpOAuthScope,
  normalizeOAuthScope,
  parseMcpOAuthOrgIdClaim,
  scopeList,
  signMcpOAuthAccessToken,
  verifyMcpOAuthAccessToken,
} from "./oauth-token.js";

const ORIGINAL_ENV = { ...process.env };
const ISSUER = "https://mail.example.com";
const RESOURCE = "https://mail.example.com/_agent-native/mcp";

const baseSign = {
  ownerEmail: "owner@example.com",
  clientId: "client-abc",
  scope: "mcp:read mcp:write",
  resource: RESOURCE,
  issuer: ISSUER,
};

beforeEach(() => {
  resetAppConfigForTests();
  process.env = { ...ORIGINAL_ENV };
  delete process.env.A2A_SECRET;
});

afterEach(() => {
  process.env = ORIGINAL_ENV;
  vi.restoreAllMocks();
});

describe("normalizeOAuthScope", () => {
  it("returns the full default scope for empty / non-string input", () => {
    expect(normalizeOAuthScope("")).toBe(MCP_OAUTH_DEFAULT_SCOPE);
    expect(normalizeOAuthScope("   ")).toBe(MCP_OAUTH_DEFAULT_SCOPE);
    expect(normalizeOAuthScope(undefined)).toBe(MCP_OAUTH_DEFAULT_SCOPE);
    expect(normalizeOAuthScope(null)).toBe(MCP_OAUTH_DEFAULT_SCOPE);
    expect(normalizeOAuthScope(123)).toBe(MCP_OAUTH_DEFAULT_SCOPE);
  });

  it("keeps only allow-listed scopes and dedupes them", () => {
    expect(normalizeOAuthScope("mcp:read mcp:read mcp:write")).toBe(
      "mcp:read mcp:write",
    );
    expect(normalizeOAuthScope("mcp:apps")).toBe("mcp:apps");
    expect(normalizeOAuthScope("mcp:read offline_access")).toBe(
      "mcp:read offline_access",
    );
  });

  it("drops unknown scopes but keeps recognised ones", () => {
    expect(normalizeOAuthScope("mcp:read openid profile")).toBe("mcp:read");
  });

  it("returns null when every requested scope is unknown (request rejected)", () => {
    expect(normalizeOAuthScope("openid profile email")).toBeNull();
    expect(normalizeOAuthScope("admin:* mcp:admin")).toBeNull();
  });

  it("default scope includes MCP permissions and durable refresh access", () => {
    expect(MCP_OAUTH_DEFAULT_SCOPE.split(" ").sort()).toEqual(
      [...MCP_OAUTH_SCOPES].sort(),
    );
  });
});

describe("scopeList", () => {
  it("splits on arbitrary whitespace and trims, ignoring undefined", () => {
    expect(scopeList("mcp:read  mcp:write\tmcp:apps")).toEqual([
      "mcp:read",
      "mcp:write",
      "mcp:apps",
    ]);
    expect(scopeList(undefined)).toEqual([]);
    expect(scopeList("")).toEqual([]);
  });
});

describe("hasMcpOAuthScope", () => {
  it("treats an undefined scope set as fully permissive (legacy tokens)", () => {
    expect(hasMcpOAuthScope(undefined, "mcp:write")).toBe(true);
  });

  it("grants only when the specific scope is present", () => {
    expect(hasMcpOAuthScope(["mcp:read"], "mcp:read")).toBe(true);
    expect(hasMcpOAuthScope(["mcp:read"], "mcp:write")).toBe(false);
    expect(hasMcpOAuthScope([], "mcp:read")).toBe(false);
  });
});

describe("signMcpOAuthAccessToken + verifyMcpOAuthAccessToken round-trip", () => {
  it.each([undefined, 1, "2", null, 4])(
    "rejects a credential version it does not know: %j",
    async (version) => {
      const token = await new jose.SignJWT({
        typ: "agent-native-mcp-oauth",
        ...(version === undefined ? {} : { credential_version: version }),
        sub: "successor@example.test",
        org_id: "org-1",
        scope: baseSign.scope,
        client_id: baseSign.clientId,
        resource: baseSign.resource,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(baseSign.issuer)
        .setAudience(baseSign.resource)
        .setExpirationTime("1h")
        .setIssuedAt()
        .sign(new TextEncoder().encode("fallback-auth-secret"));
      expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
    },
  );

  it("verifies a freshly minted token and returns the bound identity & scopes", async () => {
    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      orgId: "org-1",
      orgDomain: "example.com",
    });
    const result = await verifyMcpOAuthAccessToken(token, RESOURCE);
    expect(result).toMatchObject({
      userEmail: "owner@example.com",
      orgId: "org-1",
      orgDomain: "example.com",
      scopes: ["mcp:read", "mcp:write"],
      clientId: "client-abc",
    });
    expect(typeof result?.jti).toBe("string");
    expect(result?.grantCreatedAtMs).toBeUndefined();
  });

  it("preserves a signed grant timestamp separately from the fresh JWT iat", async () => {
    const grantCreatedAtMs = 1_700_000_000_000;

    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      grantCreatedAtMs,
    });
    const claims = jose.decodeJwt(token);
    const verified = await verifyMcpOAuthAccessToken(token, RESOURCE);

    expect(typeof claims.iat).toBe("number");
    expect(claims.iat).toBeGreaterThan(grantCreatedAtMs / 1000);
    expect(claims.grant_created_at_ms).toBe(grantCreatedAtMs);
    expect(verified).toMatchObject({
      issuedAt: claims.iat,
      grantCreatedAtMs,
    });
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "does not sign an invalid grant timestamp: %j",
    async (grantCreatedAtMs) => {
      await expect(
        signMcpOAuthAccessToken({ ...baseSign, grantCreatedAtMs }),
      ).rejects.toThrow(
        "OAuth grant creation time must be a non-negative integer.",
      );
    },
  );

  it("rejects a token with a malformed signed grant timestamp", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: baseSign.ownerEmail,
      scope: baseSign.scope,
      client_id: baseSign.clientId,
      resource: baseSign.resource,
      grant_created_at_ms: "not-a-time",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(baseSign.issuer)
      .setAudience(baseSign.resource)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("fallback-auth-secret"));

    await expect(
      verifyMcpOAuthAccessToken(token, RESOURCE),
    ).resolves.toBeNull();
  });

  it("omits org claims entirely when not provided", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    const decoded = jose.decodeJwt(token);
    expect(decoded.org_id).toBeUndefined();
    expect(decoded.org_domain).toBeUndefined();
    const result = await verifyMcpOAuthAccessToken(token, RESOURCE);
    expect(result?.orgId).toBeUndefined();
    expect(result?.orgDomain).toBeUndefined();
  });

  it("preserves an explicit Personal org claim as null", async () => {
    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      orgId: null,
    });
    const decoded = jose.decodeJwt(token);
    expect(decoded.org_id).toBeNull();
    const result = await verifyMcpOAuthAccessToken(token, RESOURCE);
    expect(result?.orgId).toBeNull();
  });

  it.each([123, { id: "org-1" }, ""])(
    "rejects a malformed org claim: %j",
    async (orgId) => {
      const token = await new jose.SignJWT({
        typ: "agent-native-mcp-oauth",
        credential_version: 2,
        sub: baseSign.ownerEmail,
        org_id: orgId,
        scope: baseSign.scope,
        client_id: baseSign.clientId,
        resource: baseSign.resource,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(baseSign.issuer)
        .setAudience(baseSign.resource)
        .setExpirationTime("1h")
        .setIssuedAt()
        .sign(new TextEncoder().encode("fallback-auth-secret"));

      expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
    },
  );

  it("distinguishes absent, Personal, and organization org claims", () => {
    expect(parseMcpOAuthOrgIdClaim({})).toEqual({ orgId: undefined });
    expect(parseMcpOAuthOrgIdClaim({ org_id: null })).toEqual({ orgId: null });
    expect(parseMcpOAuthOrgIdClaim({ org_id: "org-1" })).toEqual({
      orgId: "org-1",
    });
    expect(parseMcpOAuthOrgIdClaim({ org_id: 123 })).toBeNull();
  });

  it("sets the typ marker, issuer, audience, jti, and an expiry", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const token = await signMcpOAuthAccessToken(baseSign);
    const decoded = jose.decodeJwt(token) as any;
    expect(decoded.typ).toBe("agent-native-mcp-oauth");
    expect(decoded.credential_version).toBe(2);
    expect(decoded.iss).toBe(ISSUER);
    expect(decoded.aud).toBe(RESOURCE);
    expect(typeof decoded.jti).toBe("string");
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it("signs a service credential with a version verifiers before service assurance refuse", async () => {
    const token = await signMcpOAuthAccessToken({ ...baseSign, service: true });
    expect(jose.decodeJwt(token).credential_version).toBe(3);
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toMatchObject({
      userEmail: baseSign.ownerEmail,
    });
  });

  it("uses a provided jti when supplied", async () => {
    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      jti: "connect-jti-123",
    });
    const decoded = jose.decodeJwt(token) as any;
    expect(decoded.jti).toBe("connect-jti-123");
    const result = await verifyMcpOAuthAccessToken(token, RESOURCE);
    expect(result?.jti).toBe("connect-jti-123");
  });

  it("uses a provided expiry when supplied", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      expiresIn: "30d",
    });
    const decoded = jose.decodeJwt(token) as any;
    const lifetimeDays = (decoded.exp - decoded.iat) / 86400;
    expect(Math.round(lifetimeDays)).toBe(30);
  });

  it("prefers A2A_SECRET over the better-auth secret for signing+verify", async () => {
    process.env.A2A_SECRET = "a2a-strong-secret";
    const token = await signMcpOAuthAccessToken(baseSign);
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).not.toBeNull();
    // A token signed under A2A_SECRET must fail once the secret changes.
    delete process.env.A2A_SECRET;
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("ignores whitespace-only A2A_SECRET and falls back to the auth secret", async () => {
    process.env.A2A_SECRET = "   ";
    const token = await signMcpOAuthAccessToken(baseSign);

    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).not.toBeNull();
    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("   "), {
        audience: RESOURCE,
      }),
    ).rejects.toThrow();
    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("fallback-auth-secret"), {
        audience: RESOURCE,
      }),
    ).resolves.toBeTruthy();
  });
});

describe("verifyMcpOAuthAccessToken — audience array (host-drift tolerance)", () => {
  it("verifies when the token audience is the second entry in the array", async () => {
    const ALT_RESOURCE = "https://plan.agent-native.com/_agent-native/mcp";
    const token = await signMcpOAuthAccessToken({
      ...baseSign,
      resource: ALT_RESOURCE,
      issuer: "https://plan.agent-native.com",
    });
    // Token was minted for ALT_RESOURCE; request now arrives via RESOURCE.
    // Passing both as an array must accept the token.
    const result = await verifyMcpOAuthAccessToken(token, [
      RESOURCE,
      ALT_RESOURCE,
    ]);
    expect(result).not.toBeNull();
    expect(result?.userEmail).toBe("owner@example.com");
  });

  it("verifies when the request-derived resource is the minted audience", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    const result = await verifyMcpOAuthAccessToken(token, [
      RESOURCE,
      "https://other.agent-native.com/_agent-native/mcp",
    ]);
    expect(result).not.toBeNull();
  });

  it("normalises trailing slashes when comparing resource claims", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    const result = await verifyMcpOAuthAccessToken(token, [`${RESOURCE}/`]);
    expect(result).not.toBeNull();
  });

  it("returns null when audience array has no matching entry", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    const result = await verifyMcpOAuthAccessToken(token, [
      "https://wrong.example.com/_agent-native/mcp",
      "https://also-wrong.example.com/_agent-native/mcp",
    ]);
    expect(result).toBeNull();
  });
});

describe("verifyMcpOAuthAccessToken — secret rotation tolerance", () => {
  it("verifies a token signed with A2A_SECRET when A2A_SECRET is later removed (fallback to auth secret would fail, but secret-with-A2A was primary)", async () => {
    process.env.A2A_SECRET = "unique-a2a-secret";
    const token = await signMcpOAuthAccessToken(baseSign);
    delete process.env.A2A_SECRET;
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("verifies a token signed with fallback-auth-secret after A2A_SECRET is later added", async () => {
    delete process.env.A2A_SECRET;
    const token = await signMcpOAuthAccessToken(baseSign);
    // Now A2A_SECRET is added to the deploy — the old token (signed with
    // fallback) must still be accepted because we try both secrets.
    process.env.A2A_SECRET = "newly-added-a2a-secret";
    const result = await verifyMcpOAuthAccessToken(token, RESOURCE);
    expect(result).not.toBeNull();
    expect(result?.userEmail).toBe("owner@example.com");
  });

  it("does NOT fall through to next secret for expired tokens (expiry is definitive)", async () => {
    delete process.env.A2A_SECRET;
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    // Expired under the correct secret — must still be rejected.
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });
});

describe("MCP_OAUTH_ACCESS_TOKEN_TTL default and env override", () => {
  const ORIGINAL_ENV = { ...process.env };
  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it("default TTL string is 365d", () => {
    expect(MCP_OAUTH_ACCESS_TOKEN_TTL).toBe("365d");
  });

  it("default TTL is 365d (31536000 seconds)", () => {
    expect(MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS).toBe(365 * 86400);
  });

  it("minted token with default TTL has ~365d lifetime", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const token = await signMcpOAuthAccessToken(baseSign);
    const decoded = jose.decodeJwt(token) as any;
    const lifetimeDays = (decoded.exp - decoded.iat) / 86400;
    expect(Math.round(lifetimeDays)).toBe(365);
  });
});

describe("verifyMcpOAuthAccessToken rejection branches", () => {
  it("returns null when no resource is supplied (audience cannot be checked)", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    expect(await verifyMcpOAuthAccessToken(token, undefined)).toBeNull();
  });

  it("rejects a token whose audience differs from the requested resource", async () => {
    const token = await signMcpOAuthAccessToken(baseSign);
    expect(
      await verifyMcpOAuthAccessToken(token, "https://other.example.com/mcp"),
    ).toBeNull();
  });

  it("rejects a token signed with the wrong secret", async () => {
    const wrong = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ISSUER)
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("attacker-secret"));
    expect(await verifyMcpOAuthAccessToken(wrong, RESOURCE)).toBeNull();
  });

  it("rejects a token with the wrong typ marker (not an MCP OAuth token)", async () => {
    const token = await new jose.SignJWT({
      typ: "some-other-token",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects a token whose embedded resource claim mismatches the audience", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      client_id: "client-abc",
      resource: "https://evil.example.com/mcp",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects a token missing a subject", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      scope: "mcp:read",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects a token missing a client_id", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects a token carrying no recognised MCP scope", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "openid profile",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setExpirationTime("1h")
      .setIssuedAt()
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await new jose.SignJWT({
      typ: "agent-native-mcp-oauth",
      credential_version: 2,
      sub: "owner@example.com",
      scope: "mcp:read",
      client_id: "client-abc",
      resource: RESOURCE,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(RESOURCE)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode("fallback-auth-secret"));
    expect(await verifyMcpOAuthAccessToken(token, RESOURCE)).toBeNull();
  });

  it("rejects a structurally invalid token string", async () => {
    expect(await verifyMcpOAuthAccessToken("not-a-jwt", RESOURCE)).toBeNull();
  });
});

it("rejects an older personal access token after the deployment domain policy changes", async () => {
  const token = await signMcpOAuthAccessToken(baseSign);
  expect((await verifyMcpOAuthAccessToken(token, RESOURCE)) !== null).toBe(
    true,
  );
  process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
  resetAppConfigForTests();
  expect((await verifyMcpOAuthAccessToken(token, RESOURCE)) === null).toBe(
    true,
  );
});
