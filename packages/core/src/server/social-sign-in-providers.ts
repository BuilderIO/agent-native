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

export function buildChatGptOAuthProviderConfig(
  credentials: ChatGptSignInCredentials,
) {
  return {
    providerId: "chatgpt" as const,
    authorizationUrl: "https://auth.openai.com/api/accounts/authorize",
    tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
    userInfoUrl: "https://auth.openai.com/api/accounts/oauth/userinfo",
    clientId: credentials.clientId,
    ...(credentials.clientSecret
      ? { clientSecret: credentials.clientSecret }
      : { tokenEndpointAuth: { method: "none" as const } }),
    scopes: ["openid", "profile", "email"],
    pkce: true,
    accountSubject: ({ profile }: { profile: Record<string, unknown> }) =>
      typeof profile.sub === "string" ? profile.sub : "",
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
