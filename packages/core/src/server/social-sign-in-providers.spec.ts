import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildChatGptOAuthProviderConfig,
  getChatGptSignInClientId,
  hasChatGptSignInCredentials,
  recordActiveSocialSignInProviders,
  resetActiveSocialSignInProviders,
  resolveChatGptSignInCredentials,
  resolveDeploymentSignInMethods,
} from "./social-sign-in-providers.js";

const SIGN_IN_ENV = [
  "GOOGLE_SIGN_IN_CLIENT_ID",
  "GOOGLE_SIGN_IN_CLIENT_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "OPENAI_CLIENT_ID",
  "OPENAI_CLIENT_SECRET",
];

describe("resolveDeploymentSignInMethods", () => {
  afterEach(() => {
    resetActiveSocialSignInProviders();
    vi.unstubAllEnvs();
  });

  function clearSignInEnv() {
    for (const key of SIGN_IN_ENV) vi.stubEnv(key, "");
  }

  it("reports the providers Better Auth was handed", () => {
    clearSignInEnv();
    recordActiveSocialSignInProviders(["google", "chatgpt"]);

    expect(resolveDeploymentSignInMethods()).toEqual({
      emailPassword: true,
      google: true,
      github: false,
      chatgpt: true,
    });
  });

  it("prefers what Better Auth wired over the environment", () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "example-github-id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "example-github-secret");
    vi.stubEnv("OPENAI_CLIENT_ID", "oaiapp_example");
    recordActiveSocialSignInProviders([]);

    expect(resolveDeploymentSignInMethods().github).toBe(false);
    expect(resolveDeploymentSignInMethods().chatgpt).toBe(false);
  });

  it("falls back to the credential checks before Better Auth initialises", () => {
    clearSignInEnv();
    vi.stubEnv("GOOGLE_CLIENT_ID", "example-google-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "example-google-secret");

    expect(resolveDeploymentSignInMethods()).toEqual({
      emailPassword: true,
      google: true,
      github: false,
      chatgpt: false,
    });
  });

  it("needs both halves of a GitHub pair", () => {
    clearSignInEnv();
    vi.stubEnv("GITHUB_CLIENT_ID", "example-github-id");

    expect(resolveDeploymentSignInMethods().github).toBe(false);
  });

  it("supports Sign in with ChatGPT for both public and confidential OAuth clients", () => {
    clearSignInEnv();
    delete process.env.OPENAI_CLIENT_ID;
    delete process.env.OPENAI_CLIENT_SECRET;
    expect(hasChatGptSignInCredentials()).toBe(false);
    expect(getChatGptSignInClientId()).toBeUndefined();
    expect(resolveChatGptSignInCredentials()).toBeNull();

    vi.stubEnv("OPENAI_CLIENT_ID", "  oaiapp_public  ");
    vi.stubEnv("OPENAI_CLIENT_SECRET", "   ");
    expect(hasChatGptSignInCredentials()).toBe(true);
    expect(getChatGptSignInClientId()).toBe("oaiapp_public");
    expect(resolveChatGptSignInCredentials()).toEqual({
      clientId: "oaiapp_public",
    });
    expect(resolveDeploymentSignInMethods().chatgpt).toBe(true);
    const publicConfig = buildChatGptOAuthProviderConfig({
      clientId: "oaiapp_public",
    });
    expect(publicConfig).toMatchObject({
      providerId: "chatgpt",
      authorizationUrl: "https://auth.openai.com/api/accounts/authorize",
      tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
      userInfoUrl: "https://auth.openai.com/api/accounts/oauth/userinfo",
      clientId: "oaiapp_public",
      tokenEndpointAuth: { method: "none" },
      scopes: ["openid", "profile", "email"],
      pkce: true,
    });
    expect(publicConfig.accountSubject({ profile: { sub: "sub_123" } })).toBe(
      "sub_123",
    );
    expect(publicConfig.accountSubject({ profile: { id: "id_456" } })).toBe(
      "id_456",
    );
    expect(publicConfig.accountSubject({ profile: {} })).toBe("");

    vi.stubEnv("OPENAI_CLIENT_SECRET", "  oai_secret_value  ");
    expect(resolveChatGptSignInCredentials()).toEqual({
      clientId: "oaiapp_public",
      clientSecret: "oai_secret_value",
    });
    expect(
      buildChatGptOAuthProviderConfig({
        clientId: "oaiapp_public",
        clientSecret: "oai_secret_value",
      }),
    ).toMatchObject({
      providerId: "chatgpt",
      authorizationUrl: "https://auth.openai.com/api/accounts/authorize",
      tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
      userInfoUrl: "https://auth.openai.com/api/accounts/oauth/userinfo",
      clientId: "oaiapp_public",
      clientSecret: "oai_secret_value",
      scopes: ["openid", "profile", "email"],
      pkce: true,
    });
  });

  it("verifies ChatGPT OIDC ID tokens before returning user claims", async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-kid";
    jwk.alg = "RS256";
    const jwks = createLocalJWKSet({ keys: [jwk] });

    const config = buildChatGptOAuthProviderConfig(
      { clientId: "oaiapp_verify" },
      { jwks },
    );

    const validToken = await new SignJWT({
      sub: "user_123",
      email: "user@example.com",
      email_verified: true,
      name: "Test User",
      picture: "https://example.com/avatar.png",
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-kid" })
      .setIssuer("https://auth.openai.com")
      .setAudience("oaiapp_verify")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    await expect(config.getUserInfo({ idToken: validToken })).resolves.toEqual({
      id: "user_123",
      email: "user@example.com",
      emailVerified: true,
      name: "Test User",
      image: "https://example.com/avatar.png",
    });

    const wrongAudience = await new SignJWT({
      sub: "user_123",
      email: "user@example.com",
      email_verified: true,
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-kid" })
      .setIssuer("https://auth.openai.com")
      .setAudience("oaiapp_other")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    await expect(
      config.getUserInfo({ idToken: wrongAudience }),
    ).resolves.toBeNull();
    await expect(config.getUserInfo({})).resolves.toBeNull();

    const noEmailToken = await new SignJWT({ sub: "user_456" })
      .setProtectedHeader({ alg: "RS256", kid: "test-kid" })
      .setIssuer("https://auth.openai.com")
      .setAudience("oaiapp_verify")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          sub: "user_456",
          email: "fallback@example.com",
          email_verified: true,
          name: "Fallback User",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const fallbackConfig = buildChatGptOAuthProviderConfig(
      { clientId: "oaiapp_verify" },
      { jwks, fetchFn },
    );
    const fallbackProfile = await fallbackConfig.getUserInfo({
      idToken: noEmailToken,
      accessToken: "at_123",
    });
    expect(fallbackProfile).toEqual({
      id: "user_456",
      email: "fallback@example.com",
      emailVerified: true,
      name: "Fallback User",
    });
    expect(
      fallbackConfig.accountSubject({
        profile: fallbackProfile as Record<string, unknown>,
      }),
    ).toBe("user_456");

    const unverifiedToken = await new SignJWT({
      sub: "user_789",
      email: "unverified@example.com",
      email_verified: false,
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-kid" })
      .setIssuer("https://auth.openai.com")
      .setAudience("oaiapp_verify")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    await expect(
      config.getUserInfo({ idToken: unverifiedToken }),
    ).resolves.toBeNull();
  });
});
