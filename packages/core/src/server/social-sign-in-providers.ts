import { createRemoteJWKSet, jwtVerify } from "jose";

import {
  SIGN_IN_METHOD_ENV_VARS,
  type OrgSignInMethods,
} from "../org/sign-in-methods.js";
import { hasGoogleSignInCredentials } from "./google-oauth-credentials.js";

let activeProviders: readonly string[] | null = null;

/**
 * Record the social providers Better Auth was actually handed, including ones
 * a template passes through `socialProviders`. Settings reports this list
 * rather than re-deriving it, so it can't show a method the sign-in page lacks.
 */
export function recordActiveSocialSignInProviders(
  providers: readonly string[],
): void {
  activeProviders = [...providers];
}

/** Test seam: forget what Better Auth wired, as if it had not initialised. */
export function resetActiveSocialSignInProviders(): void {
  activeProviders = null;
}

function hasGitHubSignInCredentials(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET,
  );
}

export interface ChatGptSignInCredentials {
  clientId: string;
  clientSecret?: string;
}

const [OPENAI_CLIENT_ID_ENV, OPENAI_CLIENT_SECRET_ENV] =
  SIGN_IN_METHOD_ENV_VARS.chatgpt;

/**
 * Resolve OpenAI Sign in with ChatGPT OIDC credentials from the deployment
 * environment. Supports both confidential clients (OPENAI_CLIENT_ID +
 * OPENAI_CLIENT_SECRET) and PKCE public clients (OPENAI_CLIENT_ID only).
 */
export function resolveChatGptSignInCredentials(): ChatGptSignInCredentials | null {
  const clientId = process.env[OPENAI_CLIENT_ID_ENV]?.trim();
  if (!clientId) return null;
  const clientSecret =
    process.env[OPENAI_CLIENT_SECRET_ENV]?.trim() || undefined;
  return clientSecret ? { clientId, clientSecret } : { clientId };
}

export function hasChatGptSignInCredentials(): boolean {
  return resolveChatGptSignInCredentials() !== null;
}

export function getChatGptSignInClientId(): string | undefined {
  return resolveChatGptSignInCredentials()?.clientId;
}

const OPENAI_ISSUER = "https://auth.openai.com";
const OPENAI_JWKS_URI = "https://auth.openai.com/.well-known/jwks.json";
const OPENAI_USERINFO_URL =
  "https://auth.openai.com/api/accounts/oauth/userinfo";

let cachedOpenAiJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getOpenAiJwks(): ReturnType<typeof createRemoteJWKSet> {
  cachedOpenAiJwks ??= createRemoteJWKSet(new URL(OPENAI_JWKS_URI));
  return cachedOpenAiJwks;
}

export interface ChatGptUserInfoDeps {
  jwks?: Parameters<typeof jwtVerify>[1];
  fetchFn?: typeof fetch;
}

export function buildChatGptOAuthProviderConfig(
  credentials: ChatGptSignInCredentials,
  deps?: ChatGptUserInfoDeps,
) {
  return {
    providerId: "chatgpt" as const,
    authorizationUrl: "https://auth.openai.com/api/accounts/authorize",
    tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
    userInfoUrl: OPENAI_USERINFO_URL,
    clientId: credentials.clientId,
    ...(credentials.clientSecret
      ? { clientSecret: credentials.clientSecret }
      : { tokenEndpointAuth: { method: "none" as const } }),
    scopes: ["openid", "profile", "email"],
    pkce: true,
    accountSubject: ({ profile }: { profile: Record<string, unknown> }) =>
      typeof profile.sub === "string"
        ? profile.sub
        : typeof profile.id === "string"
          ? profile.id
          : "",
    getUserInfo: async (tokens: {
      idToken?: string | undefined;
      accessToken?: string | undefined;
    }) => {
      if (!tokens.idToken) return null;
      let payload: Record<string, unknown>;
      try {
        const verified = await jwtVerify(
          tokens.idToken,
          deps?.jwks ?? getOpenAiJwks(),
          {
            issuer: OPENAI_ISSUER,
            audience: credentials.clientId,
            algorithms: ["RS256"],
          },
        );
        payload = verified.payload as Record<string, unknown>;
      } catch {
        // coercion-ok: Better Auth getUserInfo rejects sign-in when returning null
        return null;
      }

      const sub = typeof payload.sub === "string" ? payload.sub : "";
      if (!sub) return null;

      let email = typeof payload.email === "string" ? payload.email : "";
      let emailVerified = payload.email_verified === true;
      let name = typeof payload.name === "string" ? payload.name : "";
      let image =
        typeof payload.picture === "string" ? payload.picture : undefined;

      if (!email && tokens.accessToken) {
        try {
          const fetchImpl = deps?.fetchFn ?? fetch;
          const res = await fetchImpl(OPENAI_USERINFO_URL, {
            headers: { Authorization: `Bearer ${tokens.accessToken}` },
          });
          if (res.ok) {
            const info = (await res.json()) as Record<string, unknown>;
            if (info.sub === sub) {
              if (typeof info.email === "string") email = info.email;
              emailVerified = info.email_verified === true;
              if (!name && typeof info.name === "string") name = info.name;
              if (!image && typeof info.picture === "string") {
                image = info.picture;
              }
            }
          }
        } catch {
          // coercion-ok: Better Auth getUserInfo rejects sign-in when returning null
          return null;
        }
      }

      if (!email || !emailVerified) return null;
      return {
        id: sub,
        email,
        emailVerified: true,
        name: name || email,
        ...(image ? { image } : {}),
      };
    },
  };
}

/**
 * The sign-in methods this deployment offers. Before Better Auth initialises
 * in this process, it falls back to the same credential checks Better Auth
 * runs when it does.
 */
export function resolveDeploymentSignInMethods(): OrgSignInMethods {
  if (activeProviders) {
    return {
      emailPassword: true,
      google: activeProviders.includes("google"),
      github: activeProviders.includes("github"),
      chatgpt: activeProviders.includes("chatgpt"),
    };
  }
  return {
    emailPassword: true,
    google: hasGoogleSignInCredentials(),
    github: hasGitHubSignInCredentials(),
    chatgpt: hasChatGptSignInCredentials(),
  };
}
