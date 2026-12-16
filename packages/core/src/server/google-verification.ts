import { createHmac } from "node:crypto";

import { deleteCookie, getCookie, setCookie, type H3Event } from "h3";

import { getAppConfig } from "../app-config/index.js";
import { getWorkspaceConnectionProvider } from "../connections/catalog.js";
import {
  decryptSharedSecretValue,
  encryptSharedSecretValue,
} from "../secrets/crypto.js";
import type { AuthSession } from "./auth.js";
import { getRequestContext } from "./request-context.js";

export const googleVerificationCookie = "__Host-an-google-verification";
const lifetime = 1800;
const grants = new WeakMap<
  object,
  { accessToken: string; expires: number; email: string }
>();

function providerScopes(id: string) {
  const scopes = getWorkspaceConnectionProvider(id)?.oauth?.scopes;
  if (!scopes?.length)
    throw new Error("Missing Google OAuth scope configuration for " + id);
  return scopes;
}

// Only an already authenticated browser can opt in. Bind the signed OAuth
// state and temporary grant to that login, deployment and client.
export function verificationConfig(
  session: AuthSession | null,
  origin: string,
) {
  const {
    googleVerificationEmail,
    googleVerificationMode: mode,
    googleVerificationClientId: clientId,
    googleVerificationClientSecret: clientSecret,
    googleVerificationOrigin,
  } = getAppConfig().auth;
  const email = googleVerificationEmail?.toLowerCase();

  if (
    !clientId ||
    !clientSecret ||
    !email ||
    !session?.token ||
    session.emailVerified !== true ||
    session.email.toLowerCase() !== email ||
    !origin.startsWith("https://") ||
    origin !== googleVerificationOrigin
  )
    return null;
  const data = mode === "workspace";
  if (!data && mode !== "identity") return null;
  const scopes = data
    ? [
        ...new Set(
          ["gmail", "google_calendar"].flatMap((id) => providerScopes(id)),
        ),
      ]
    : ["openid", "email", "profile"];
  const binding = createHmac("sha256", clientSecret)
    .update(
      JSON.stringify([
        "verification",
        origin,
        clientId,
        email,
        session.token,
        scopes,
      ]),
    )
    .digest("base64url");
  return { email, clientId, clientSecret, scopes, binding, data };
}

type Config = NonNullable<ReturnType<typeof verificationConfig>>;

export function finishVerification(
  event: H3Event,
  config: Config,
  tokens: { access_token?: string; expires_in?: number; scope?: string },
) {
  const granted = new Set(tokens.scope?.split(" "));
  if (
    !tokens.access_token ||
    !tokens.expires_in ||
    !Number.isFinite(tokens.expires_in) ||
    tokens.expires_in <= 0 ||
    config.scopes.some(
      (scope) =>
        !granted.has(scope) &&
        !(
          (scope === "email" || scope === "profile") &&
          granted.has("https://www.googleapis.com/auth/userinfo." + scope)
        ),
    )
  )
    return null;
  if (config.data) {
    const maxAge = Math.min(lifetime, tokens.expires_in);
    const value = encryptSharedSecretValue(
      JSON.stringify({
        binding: config.binding,
        accessToken: tokens.access_token,
        expires: Date.now() + maxAge * 1000,
      }),
    );
    setCookie(event, googleVerificationCookie, value, {
      httpOnly: true,
      secure: true,
      path: "/",
      sameSite: "lax",
      maxAge,
    });
  }
  const response = new Response(null, {
    status: 303,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      Location: config.data ? "/mail-2/" : "/",
    },
  });
  for (const value of event.res.headers.getSetCookie())
    response.headers.append("Set-Cookie", value);
  return response;
}

// No refresh, persistence in the account store, or propagation to workers.
export function bindVerificationGrant(
  event: H3Event,
  session: AuthSession,
  origin: string,
) {
  const memo = getRequestContext()?.requestMemo;
  const value = getCookie(event, googleVerificationCookie);
  if (!memo || !value) return;
  const config = verificationConfig(session, origin);
  if (!config?.data) return;
  try {
    const grant = JSON.parse(decryptSharedSecretValue(value));
    if (
      grant.binding === config.binding &&
      typeof grant.accessToken === "string" &&
      Number.isFinite(grant.expires) &&
      grant.expires > Date.now()
    )
      grants.set(memo, {
        accessToken: grant.accessToken,
        expires: grant.expires,
        email: config.email,
      });
  } catch {
    deleteCookie(event, googleVerificationCookie, {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    });
  }
}

export function verificationAccessToken(
  provider: string | undefined,
  user: string,
  owner: string,
  account: string,
  required: readonly string[] = [],
) {
  if (provider !== "gmail" && provider !== "google_calendar") return;
  const memo = getRequestContext()?.requestMemo;
  const grant = memo && grants.get(memo);
  if (
    !grant ||
    grant.expires <= Date.now() ||
    ![user, owner, account].every(
      (value) => value.toLowerCase() === grant.email,
    )
  )
    return;
  const scopes: readonly string[] = providerScopes(provider);
  if (required.some((scope) => !scopes.includes(scope)))
    throw new Error("Missing Google verification scope");
  return grant.accessToken;
}
